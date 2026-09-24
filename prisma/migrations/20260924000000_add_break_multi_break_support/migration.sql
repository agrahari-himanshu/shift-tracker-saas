-- HAND-EDITED MIGRATION — DO NOT let a future `prisma migrate dev` regenerate this file.
-- This is the THIRD documented case (alongside PayrollAdjustmentPolicy's scope-based partial
-- unique indexes and DeviceEnrollmentCode's unconsumed-code partial unique index, TDD §3) where
-- `prisma migrate dev` cannot regenerate the migration correctly on its own: it has no way to
-- express "backfill existing TimeLog.breakStartAt/breakEndAt data into new Break rows before
-- dropping the two columns" — a naive `prisma migrate dev` diff would just drop the columns and
-- silently discard that data.
--
-- TDD §3 / §8.1 revision notes (2026-09-24): "Multiple breaks per shift," previously out of
-- scope (FDD §3), is now in scope by product decision. `TimeLog.breakStartAt`/`breakEndAt` (a
-- single pair) is replaced by a `Break[]` child relation.

-- 1. Create the Break table with FK to TimeLog(id), indexed on timeLogId.
CREATE TABLE "Break" (
    "id" TEXT NOT NULL,
    "timeLogId" TEXT NOT NULL,
    "breakStartAt" TIMESTAMP(3) NOT NULL,
    "breakEndAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Break_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Break_timeLogId_idx" ON "Break"("timeLogId");

ALTER TABLE "Break" ADD CONSTRAINT "Break_timeLogId_fkey" FOREIGN KEY ("timeLogId") REFERENCES "TimeLog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 2. Backfill: for every TimeLog with a non-null breakStartAt, insert one Break row copying the
--    breakStartAt/breakEndAt pair (breakEndAt may be null — an open break that was never closed,
--    that data is preserved, not dropped) — TimeLogs with no breakStartAt produce no Break row.
--    Uses the TimeLog's own createdAt/updatedAt for the Break row's createdAt/updatedAt — this
--    is a deliberate choice (not "now()") so a backfilled Break row's audit-visible timestamps
--    reflect when the original TimeLog write happened, not when this migration ran.
--    Guarded with `WHERE NOT EXISTS` against a Break row already backfilled from the same
--    TimeLog (matched by timeLogId + breakStartAt) so re-running this file is idempotent and
--    never double-inserts.
INSERT INTO "Break" ("id", "timeLogId", "breakStartAt", "breakEndAt", "createdAt", "updatedAt")
SELECT
    gen_random_uuid()::text,
    "TimeLog"."id",
    "TimeLog"."breakStartAt",
    "TimeLog"."breakEndAt",
    "TimeLog"."createdAt",
    "TimeLog"."updatedAt"
FROM "TimeLog"
WHERE "TimeLog"."breakStartAt" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "Break"
    WHERE "Break"."timeLogId" = "TimeLog"."id"
      AND "Break"."breakStartAt" = "TimeLog"."breakStartAt"
  );

-- 3. Drop the now-superseded flat columns from TimeLog.
ALTER TABLE "TimeLog" DROP COLUMN "breakStartAt";
ALTER TABLE "TimeLog" DROP COLUMN "breakEndAt";
