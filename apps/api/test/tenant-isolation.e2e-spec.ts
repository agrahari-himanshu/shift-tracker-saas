import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

/**
 * TDD §4.1/§15 — Company A's JWT must never read/write Company B's Company/CompanyMembership
 * data through any endpoint, and a mismatch is 404, never 403 (existence not disclosed).
 *
 * RLS note (TDD §4.2): this phase's `docker-compose.yml` only provisions the default
 * `postgres` superuser role for the app's own `DATABASE_URL` — there is no separate
 * non-superuser app role yet. TDD §4.2 states RLS is a no-op for a superuser/BYPASSRLS role,
 * so wiring `ENABLE ROW LEVEL SECURITY` + `SET LOCAL app.current_company_id` now would be
 * defense-in-depth theater that can't actually defend anything in this environment. This
 * suite therefore only exercises the Prisma-middleware fail-closed behavior (the primary
 * mechanism per TDD §4.1) and does NOT assert a non-superuser DB role, since none is
 * provisioned in Phase 0/1 infra — flagged in the final report as a gap for
 * `INFRASTRUCTURE_FDD.md`/a follow-up phase, not silently invented here.
 */
describe('tenant-isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signup(email: string, companyName: string) {
    const res = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email, password: 'password-123456', companyName });
    const decoded = JSON.parse(Buffer.from(res.body.accessToken.split('.')[1], 'base64').toString());
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string };
  }

  it('Company A cannot READ Company B via GET /companies/:id (404, not 403)', async () => {
    const a = await signup('a1@example.com', 'CompanyA1');
    const b = await signup('b1@example.com', 'CompanyB1');

    await request(app.getHttpServer())
      .get(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);
  });

  it('Company A cannot UPDATE Company B via PATCH /companies/:id (404, not 403)', async () => {
    const a = await signup('a2@example.com', 'CompanyA2');
    const b = await signup('b2@example.com', 'CompanyB2');

    await request(app.getHttpServer())
      .patch(`/companies/${b.companyId}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'Hijacked Name' })
      .expect(404);

    const stillOriginal = await prisma.company.findUniqueOrThrow({ where: { id: b.companyId } });
    expect(stillOriginal.name).toBe('CompanyB2');
  });

  it('Company A cannot list/delete Company B members via DELETE /companies/:id/members/:membershipId (404)', async () => {
    const a = await signup('a3@example.com', 'CompanyA3');
    const b = await signup('b3@example.com', 'CompanyB3');
    const bMembership = await prisma.companyMembership.findFirstOrThrow({ where: { companyId: b.companyId } });

    await request(app.getHttpServer())
      .delete(`/companies/${b.companyId}/members/${bMembership.id}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);

    const stillThere = await prisma.companyMembership.findUnique({ where: { id: bMembership.id } });
    expect(stillThere).not.toBeNull();
  });

  it('Company A cannot read Company B audit log via GET /companies/:id/audit-log (404)', async () => {
    const a = await signup('a4@example.com', 'CompanyA4');
    const b = await signup('b4@example.com', 'CompanyB4');

    await request(app.getHttpServer())
      .get(`/companies/${b.companyId}/audit-log`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);
  });

  it('Prisma middleware fails closed: a tenant-scoped query with no companyId in context throws', async () => {
    // Exercises the middleware directly, outside any request context (no TenantGuard ran).
    await expect(prisma.invite.findMany()).rejects.toThrow(/no companyId in request context/i);
  });
});
