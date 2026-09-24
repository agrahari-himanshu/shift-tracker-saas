/**
 * Standalone idempotency check for the HAND-EDITED migration
 * `prisma/migrations/20260924000000_add_break_multi_break_support/migration.sql` (TDD §3/§8.1
 * revision notes, 2026-09-24 — "multiple breaks per shift"). Not a Jest spec: this exercises
 * real DDL/DML against a real Postgres connection (schema-isolated, not the app's own
 * TimeLog/Break tables) — mirrors this repo's plain-PrismaClient seed-script pattern
 * (seed-demo-data.ts et al.), no Nest module graph needed.
 *
 * What it proves: applying the migration file's backfill INSERT (steps 1-2: create the `Break`
 * table, then backfill non-null `breakStartAt` rows into it) TWICE against the same seeded
 * `TimeLog` snapshot inserts the same Break rows only once — the `WHERE NOT EXISTS (...)` guard
 * in the migration file is load-bearing, not decorative. Step 3 (DROP COLUMN) is deliberately
 * NOT run here — once those columns are dropped, the backfill SELECT can no longer run at all
 * (by design, since there's nothing left to backfill from), so re-running the *whole* file a
 * second time after a real deploy is not the scenario this guards; re-running the backfill
 * portion itself (e.g. a partially-failed migration retried) is.
 *
 * Runs inside its own schema (`break_backfill_idempotency_check`, dropped and recreated each
 * run) inside whatever `DATABASE_URL` is configured — isolated from the app's real `TimeLog`/
 * `Break` tables, so it's safe to run against a dev or test database.
 *
 * Usage: pnpm --filter api exec ts-node -P tsconfig.json src/dev-data/verify-break-backfill-idempotency.ts
 */
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SCHEMA = 'break_backfill_idempotency_check';
const MIGRATION_PATH = join(
  __dirname,
  '../../../../prisma/migrations/20260924000000_add_break_multi_break_support/migration.sql',
);

function extractBackfillSql(fullMigrationSql: string): string {
  // Steps 1-2 only (table creation + backfill INSERT) — stop before step 3's DROP COLUMN,
  // which would remove the very columns this backfill reads from.
  const dropStepMarker = '-- 3. Drop the now-superseded flat columns from TimeLog.';
  const idx = fullMigrationSql.indexOf(dropStepMarker);
  if (idx === -1) {
    throw new Error(`Could not find step-3 marker in ${MIGRATION_PATH} — migration file shape changed?`);
  }
  return fullMigrationSql.slice(0, idx);
}

/**
 * `$executeRawUnsafe` only accepts a single SQL command per call — split the extracted
 * multi-statement backfill SQL into individual statements (naive `;`-split; the migration
 * file's own SQL has no semicolons inside string literals to worry about) and run each in
 * order, skipping any chunk that's empty/comment-only after trimming.
 */
function splitIntoStatements(sql: string): string[] {
  return sql
    .split(';')
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0 && !chunk.split('\n').every((line) => line.trim().startsWith('--') || line.trim() === ''));
}

async function main() {
  const fullMigrationSql = readFileSync(MIGRATION_PATH, 'utf-8');
  const backfillSql = extractBackfillSql(fullMigrationSql);

  // A fresh schema, isolated from the app's own `TimeLog`/`Break` tables. `?schema=` on the
  // connection string (not a bare `SET search_path`) is what makes this reliable across
  // Prisma's pooled connections — `SET search_path` on one physical connection wouldn't
  // necessarily apply to whichever connection a later query happens to reuse.
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error('DATABASE_URL must be set to run this check.');
  }
  const scopedUrl = new URL(baseUrl);
  scopedUrl.searchParams.set('schema', SCHEMA);

  const admin = new PrismaClient({ datasources: { db: { url: baseUrl } } });
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE;`);
  await admin.$executeRawUnsafe(`CREATE SCHEMA "${SCHEMA}";`);
  await admin.$disconnect();

  const prisma = new PrismaClient({ datasources: { db: { url: scopedUrl.toString() } } });
  try {
    // Minimal TimeLog shape needed by the backfill SELECT (id, breakStartAt, breakEndAt,
    // createdAt, updatedAt) — Break's own shape is created for real by the migration SQL below.
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "TimeLog" (
        "id" TEXT PRIMARY KEY,
        "breakStartAt" TIMESTAMP(3),
        "breakEndAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Three seeded scenarios: closed break, still-open break (breakEndAt null, must NOT be
    // dropped by the backfill), and no break at all (must produce zero Break rows).
    await prisma.$executeRawUnsafe(`
      INSERT INTO "TimeLog" ("id", "breakStartAt", "breakEndAt") VALUES
        ('tl-closed-break', now() - interval '4 hours', now() - interval '3 hours 30 minutes'),
        ('tl-open-break', now() - interval '4 hours', NULL),
        ('tl-no-break', NULL, NULL);
    `);

    // The migration file's steps 1-2 are: CREATE TABLE "Break", CREATE INDEX, ALTER TABLE ADD
    // CONSTRAINT, then the backfill INSERT. Only the INSERT is what needs to be re-runnable
    // (a real `prisma migrate deploy` never re-runs an already-applied migration's DDL — this
    // check targets the specific "backfill INSERT retried" scenario the WHERE NOT EXISTS guard
    // exists for). Run the DDL once, then the INSERT (verbatim from the migration file) twice.
    const statements = splitIntoStatements(backfillSql);
    const insertStatement = statements[statements.length - 1];
    if (!/INSERT INTO "Break"/i.test(insertStatement)) {
      throw new Error('Expected the last extracted statement to contain the backfill INSERT — migration file shape changed?');
    }
    for (const statement of statements.slice(0, -1)) {
      await prisma.$executeRawUnsafe(statement);
    }

    await prisma.$executeRawUnsafe(insertStatement);
    const afterFirstRun = await prisma.$queryRawUnsafe<{ timeLogId: string; count: bigint }[]>(
      `SELECT "timeLogId", count(*) as count FROM "Break" GROUP BY "timeLogId" ORDER BY "timeLogId";`,
    );

    await prisma.$executeRawUnsafe(insertStatement);
    const afterSecondRun = await prisma.$queryRawUnsafe<{ timeLogId: string; count: bigint }[]>(
      `SELECT "timeLogId", count(*) as count FROM "Break" GROUP BY "timeLogId" ORDER BY "timeLogId";`,
    );

    const totalAfterFirst = afterFirstRun.reduce((sum, row) => sum + Number(row.count), 0);
    const totalAfterSecond = afterSecondRun.reduce((sum, row) => sum + Number(row.count), 0);

    console.log('Break rows after run 1:', afterFirstRun);
    console.log('Break rows after run 2:', afterSecondRun);

    // Exactly 2 Break rows expected (tl-closed-break, tl-open-break) — tl-no-break produces none.
    if (totalAfterFirst !== 2) {
      throw new Error(`Expected 2 Break rows after the first backfill run, got ${totalAfterFirst}`);
    }
    if (totalAfterSecond !== totalAfterFirst) {
      throw new Error(
        `Idempotency violated: backfill produced ${totalAfterFirst} rows on the first run but ` +
          `${totalAfterSecond} after re-running it — the WHERE NOT EXISTS guard did not prevent a double-insert.`,
      );
    }
    for (const row of afterFirstRun) {
      if (Number(row.count) !== 1) {
        throw new Error(`Expected exactly 1 Break row for TimeLog ${row.timeLogId}, got ${row.count}`);
      }
    }

    // Confirm the open break (breakEndAt: null) was preserved, not dropped.
    const openBreak = await prisma.$queryRawUnsafe<{ breakEndAt: Date | null }[]>(
      `SELECT "breakEndAt" FROM "Break" WHERE "timeLogId" = 'tl-open-break';`,
    );
    if (openBreak.length !== 1 || openBreak[0].breakEndAt !== null) {
      throw new Error('Expected the open break (breakEndAt: null) to be backfilled with breakEndAt still null.');
    }

    console.log('PASS: backfill migration SQL is idempotent — re-running it did not double-insert.');
  } finally {
    await prisma.$disconnect();
    const cleanup = new PrismaClient({ datasources: { db: { url: baseUrl } } });
    await cleanup.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE;`);
    await cleanup.$disconnect();
  }
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exitCode = 1;
});
