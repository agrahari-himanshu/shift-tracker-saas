import { PrismaService } from './prisma.service';
import { tenantContextStorage } from '../tenant/tenant-context';
import { randomUUID } from 'node:crypto';

/**
 * Exercises `rls-session-context.extension.ts` against a real Postgres connection (this
 * codebase's own convention — FDD §11 — never mocks the database for anything RLS-adjacent).
 * Uses the non-superuser `shift_tracker_app` role from `.env.test`, the same role production
 * runs as, so a regression here reproduces the exact 42501/empty-read failure mode this
 * extension exists to fix.
 */
describe('rlsSessionContextExtension', () => {
  let prisma: PrismaService;
  let extended: ReturnType<PrismaService['withRlsSessionContext']>;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.onModuleInit();
    extended = prisma.withRlsSessionContext();
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  async function createCompany(name: string) {
    const companyId = randomUUID();
    const userId = randomUUID();
    await (extended as any).$executeRawUnsafe(
      `INSERT INTO "User" ("id","email","passwordHash","createdAt","updatedAt") VALUES ($1,$2,'x',now(),now())`,
      userId,
      `${userId}@example.com`,
    );
    await (extended as any).$executeRawUnsafe(
      `INSERT INTO "Company" ("id","name","slug","status","planStatus","ownerUserId","createdAt","updatedAt") VALUES ($1,$2,$3,'ACTIVE','NONE',$4,now(),now())`,
      companyId,
      name,
      `${name}-${companyId}`,
      userId,
    );
    return { companyId, userId };
  }

  it('propagates companyId into Postgres session context so an RLS-protected insert succeeds', async () => {
    const { companyId, userId } = await createCompany('rls-ext-insert-co');

    await tenantContextStorage.run({ companyId }, async () => {
      const invite = await (extended as any).invite.create({
        data: {
          companyId,
          invitedEmail: 'insert-test@example.com',
          tokenHash: `token-${randomUUID()}`,
          role: 'OWNER',
          invitedByUserId: userId,
          expiresAt: new Date(Date.now() + 1000 * 60 * 60),
        },
      });
      expect(invite.companyId).toBe(companyId);
    });
  });

  it('RLS still blocks a cross-tenant insert even through the extension (companyId injected by tenantScopingMiddleware always matches the caller\'s own context)', async () => {
    // tenantScopingMiddleware always injects the *caller's own* companyId into `data`, so there
    // is no legitimate way to reach this extension with a mismatched companyId via the ORM path
    // — this test instead proves the negative directly: raw SQL with the session variable set to
    // a DIFFERENT company than the row's own companyId is rejected by the RLS policy itself, not
    // by the extension (defense-in-depth, TDD §4.2).
    const { companyId: companyA } = await createCompany('rls-ext-a');
    const { companyId: companyB, userId: userB } = await createCompany('rls-ext-b');

    await tenantContextStorage.run({ companyId: companyA }, async () => {
      await expect(
        (extended as any).$transaction([
          (extended as any).$executeRaw`SELECT set_config('app.current_company_id', ${companyA}, true)`,
          (extended as any).$executeRawUnsafe(
            `INSERT INTO "Invite" ("id","companyId","invitedEmail","tokenHash","role","invitedByUserId","expiresAt") VALUES ($1,$2,$3,$4,'OWNER',$5,now()+interval '1 hour')`,
            randomUUID(),
            companyB,
            'cross-tenant@example.com',
            `token-${randomUUID()}`,
            userB,
          ),
        ]),
      ).rejects.toThrow(/row-level security/i);
    });
  });

  it('leaves an RLS-protected query unwrapped (no SET LOCAL attempt) when there is no tenant context, deferring to tenantScopingMiddleware\'s own fail-closed throw', async () => {
    // No `tenantContextStorage.run(...)` around this call — mirrors a query issued with no
    // AsyncLocalStorage tenant context at all (this extension never enforces "must have a
    // companyId" itself; `tenantScopingMiddleware`'s `$use` layer does, TDD §4.1). Asserting on
    // that specific error (rather than e.g. a hang or a swallowed exception) proves this
    // extension doesn't intercept/mask the fail-closed check when there's genuinely no context.
    await expect((extended as any).restaurant.findMany({ take: 1 })).rejects.toThrow(
      /no companyId in request context/,
    );
  });

  it('does not touch models with no RLS policy (e.g. Company) even with a tenant context set', async () => {
    const { companyId } = await createCompany('rls-ext-passthrough');
    await tenantContextStorage.run({ companyId }, async () => {
      await expect((extended as any).company.findUnique({ where: { id: companyId } })).resolves.toMatchObject({
        id: companyId,
      });
    });
  });
});
