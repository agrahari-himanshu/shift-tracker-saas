import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';

/**
 * TDD §4.1/§15 — Company A's JWT must never read/write Company B's Company/CompanyMembership
 * data through any endpoint, and a mismatch is 404, never 403 (existence not disclosed).
 *
 * RLS enforcement (TDD §4.2 Phase 1 closeout): The app role is now provisioned as non-superuser
 * with RLS policies enabled. This suite exercises both layers:
 * 1. Prisma-middleware fail-closed behavior (primary mechanism per TDD §4.1)
 * 2. Database-level RLS enforcement via non-superuser role (defense-in-depth per TDD §4.2)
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

  it('Verify app database role is non-superuser (TDD §4.2)', async () => {
    // The app's DATABASE_URL must use a non-superuser role for RLS to be enforceable.
    // This assertion verifies the role connected via the standard app connection cannot bypass RLS.
    const result = await prisma.$queryRaw<
      Array<{ current_role: string; bypass_rls: boolean }>
    >`
      SELECT current_user AS current_role,
             (SELECT usebypassrls FROM pg_user WHERE usename = current_user) AS bypass_rls
    `;
    expect(result).toHaveLength(1);
    expect(result[0].current_role).toBe('shift_tracker_app');
    expect(result[0].bypass_rls).toBe(false);
  });

  it('RLS policy blocks cross-tenant select via direct SQL (TDD §4.2 defense-in-depth)', async () => {
    // Create two companies
    const a = await signup('a5@example.com', 'CompanyA5');
    const b = await signup('b5@example.com', 'CompanyB5');

    // Create a restaurant in Company B via the real endpoint (not a direct Prisma call inside
    // a manually-constructed tenant context — that bypasses the middleware/extension chain
    // that propagates companyId into Postgres's RLS session variable; see the identical fix
    // applied to feature-flags-gate.e2e-spec.ts).
    const restaurantBRes = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ name: 'RestaurantB', address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    const restaurantB = restaurantBRes.body;

    // Attempt to read Company B's restaurant while in Company A's context.
    // With RLS enforced, this should return no rows even though the restaurant exists.
    await expect(
      prisma.$transaction(async (tx) => {
        // Set context to Company A
        // SET/SET LOCAL don't accept bind parameters in Postgres — set_config() is the
        // parameterized equivalent (same as rls-session-context.extension.ts uses).
        await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
        // Try to read Company B's restaurant directly
        const result = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Restaurant" WHERE id = ${restaurantB.id}
        `;
        return result;
      }),
    ).resolves.toEqual([]);
  });

  it('RLS policy allows same-tenant select via direct SQL', async () => {
    // Create two restaurants in Company A
    const a = await signup('a6@example.com', 'CompanyA6');

    const restaurantRes = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ name: 'RestaurantA', address: '456 Oak Ave', timezone: 'America/Los_Angeles' })
      .expect(201);
    const restaurant = restaurantRes.body;

    // Read Company A's restaurant while in Company A's context.
    // With RLS enforced, this should succeed.
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_company_id', ${a.companyId}, true)`;
      return await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Restaurant" WHERE id = ${restaurant.id}
      `;
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(restaurant.id);
  });
});
