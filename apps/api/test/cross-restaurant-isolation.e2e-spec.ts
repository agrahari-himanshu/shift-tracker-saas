import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext, tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §4.1/§4.3 — Phase 2: Cross-restaurant staff isolation
 * Verifies tenant scoping at the restaurant level within a company
 *
 * Tests:
 * - Staff from Restaurant A cannot be accessed from Restaurant B (404, not 403)
 * - Staff query only returns same-restaurant staff
 * - Audit logs don't expose cross-restaurant data
 * - This is distinct from cross-company isolation (tenant-isolation.e2e-spec.ts)
 * - Tests within a single company, multiple restaurants
 */
describe('cross-restaurant-isolation (e2e)', () => {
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
    return {
      accessToken: res.body.accessToken as string,
      companyId: decoded.companyId as string,
      userId: decoded.sub as string,
    };
  }

  async function createRestaurant(accessToken: string, name: string) {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name,
        address: '123 Main St',
        timezone: 'America/New_York',
      });
    return res.body.id;
  }

  async function createStaff(accessToken: string, restaurantId: string, name: string, pin: string) {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name,
        pin,
      });
    return res.body.id;
  }

  /**
   * Direct-insert helper for a usable raw invite token — mirrors invite-flow.e2e-spec.ts's
   * `createRawInvite`. By design (TDD §6.4), `POST /companies/:id/invites` only ever returns
   * the SHA-256 `tokenHash`, never the raw token (the raw value only ever exists in the
   * emailed link), so tests that need to actually accept an invite must mint their own raw
   * token and insert the matching hash directly.
   */
  async function createRawInvite(
    companyId: string,
    invitedByUserId: string,
    invitedEmail: string,
    role: 'OWNER' | 'MANAGER',
    restaurantId: string | null = null,
  ) {
    const rawToken = `raw-${invitedEmail}-${Math.random()}`;
    // NOTE: the callback must be `async` AND internally `await` the Prisma call (not just
    // return the un-awaited promise) — otherwise the AsyncLocalStorage companyId set by this
    // `.run()` does not reliably survive into the RLS session-context extension's internal
    // `$transaction([setConfig, query])` batching, and the create throws
    // "Tenant-scoped query on Invite with no companyId in request context" from
    // tenant-scoping.middleware.ts's fail-closed check. Confirmed via isolated repro: the bare
    // arrow-returning-a-promise form fails; wrapping the same call in `await` inside an `async`
    // callback fixes it.
    await tenantContextStorage.run({ companyId }, async () =>
      await prisma.invite.create({
        data: {
          companyId,
          restaurantId,
          invitedEmail,
          tokenHash: createHash('sha256').update(rawToken).digest('hex'),
          role,
          invitedByUserId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    );
    return rawToken;
  }

  describe('Staff access isolation', () => {
    it('staff from Restaurant A cannot be read from Restaurant B endpoint (404)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      const staffAId = await createStaff(owner.accessToken, restaurantAId, 'Staff A', '1111');

      // Access via Restaurant A: OK
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantAId}/staff/${staffAId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      // Access via Restaurant B: 404 (not 403)
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantBId}/staff/${staffAId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(404);
    });

    it('staff from Restaurant A cannot be updated from Restaurant B endpoint (404)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      const staffAId = await createStaff(owner.accessToken, restaurantAId, 'Staff A', '1111');

      // Attempt to update via Restaurant B: 404
      await request(app.getHttpServer())
        .patch(`/restaurants/${restaurantBId}/staff/${staffAId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Hijacked' })
        .expect(404);

      // Verify original value unchanged
      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () => {
        return await prisma.staff.findUnique({ where: { id: staffAId } });
      });
      expect(staff?.name).toBe('Staff A');
    });

    it('staff from Restaurant A cannot be deleted from Restaurant B endpoint (404)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      const staffAId = await createStaff(owner.accessToken, restaurantAId, 'Staff A', '1111');

      // Attempt to delete via Restaurant B: 404
      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantBId}/staff/${staffAId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(404);

      // Verify staff still exists and not deleted
      const staff = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: staffAId } }),
      );
      expect(staff?.isDeleted).toBe(false);
    });
  });

  describe('Staff list isolation', () => {
    it('staff list for Restaurant A does not include Restaurant B staff', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      const staffA1 = await createStaff(owner.accessToken, restaurantAId, 'Staff A1', '1111');
      const staffA2 = await createStaff(owner.accessToken, restaurantAId, 'Staff A2', '2222');
      const staffB1 = await createStaff(owner.accessToken, restaurantBId, 'Staff B1', '3333');

      const listA = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantAId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(listA.body).toHaveLength(2);
      expect(listA.body.map((s: any) => s.id)).toContain(staffA1);
      expect(listA.body.map((s: any) => s.id)).toContain(staffA2);
      expect(listA.body.map((s: any) => s.id)).not.toContain(staffB1);

      const listB = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantBId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(listB.body).toHaveLength(1);
      expect(listB.body[0].id).toBe(staffB1);
    });

    it('empty list when no staff in restaurant', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');

      const list = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantAId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(list.body).toEqual([]);
    });
  });

  describe('Manager restaurant-scoped access', () => {
    it('manager sees staff only from managed restaurants', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      // Create staff in both restaurants
      const staffA = await createStaff(owner.accessToken, restaurantAId, 'Staff A', '1111');
      const staffB = await createStaff(owner.accessToken, restaurantBId, 'Staff B', '2222');

      // Assign manager to only Restaurant A — obtain a usable raw token via direct insert
      // (POST /companies/:id/invites only ever returns the tokenHash, per TDD §6.4).
      const rawToken = await createRawInvite(
        owner.companyId,
        owner.userId,
        'manager@example.com',
        'MANAGER',
        restaurantAId,
      );

      const managerToken = await request(app.getHttpServer())
        .post(`/invites/${rawToken}/accept`)
        .send({ password: 'manager-password-123456' });

      // Manager can list staff from Restaurant A
      const listA = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantAId}/staff`)
        .set('Authorization', `Bearer ${managerToken.body.accessToken}`)
        .expect(200);

      expect(listA.body).toHaveLength(1);
      expect(listA.body[0].id).toBe(staffA);

      // Manager cannot access Restaurant B
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantBId}/staff`)
        .set('Authorization', `Bearer ${managerToken.body.accessToken}`)
        .expect(404);
    });
  });

  describe('Audit log restaurant scoping', () => {
    it('audit log reflects restaurant context (restaurantId field)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');

      const staffAId = await createStaff(owner.accessToken, restaurantAId, 'Staff A', '1111');

      // Find audit log for staff creation
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          companyId: owner.companyId,
          entityType: 'Staff',
          entityId: staffAId,
        },
      });

      expect(auditLogs.length).toBeGreaterThan(0);
      const creationLog = auditLogs.find((log) => log.action === 'staff.created');
      expect(creationLog).not.toBeNull();
      expect(creationLog?.restaurantId).toBe(restaurantAId);
    });

    it('manager sees audit logs only for their restaurants', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      // Create staff in both restaurants
      const staffA = await createStaff(owner.accessToken, restaurantAId, 'Staff A', '1111');
      const staffB = await createStaff(owner.accessToken, restaurantBId, 'Staff B', '2222');

      // Assign manager to only Restaurant A — obtain a usable raw token via direct insert
      // (POST /companies/:id/invites only ever returns the tokenHash, per TDD §6.4).
      const rawToken = await createRawInvite(
        owner.companyId,
        owner.userId,
        'manager@example.com',
        'MANAGER',
        restaurantAId,
      );

      const managerToken = await request(app.getHttpServer())
        .post(`/invites/${rawToken}/accept`)
        .send({ password: 'manager-password-123456' });

      // Manager queries audit log
      const managerAuditRes = await request(app.getHttpServer())
        .get(`/companies/${owner.companyId}/audit-log`)
        .set('Authorization', `Bearer ${managerToken.body.accessToken}`)
        .expect(200);

      // Should see only Restaurant A's audit entries
      const restaurantAEntries = managerAuditRes.body.filter((log: any) => log.restaurantId === restaurantAId);
      const restaurantBEntries = managerAuditRes.body.filter((log: any) => log.restaurantId === restaurantBId);

      // Should have entries for Restaurant A
      expect(restaurantAEntries.length).toBeGreaterThan(0);
      // Should NOT have entries for Restaurant B
      expect(restaurantBEntries.length).toBe(0);
    });
  });

  describe('PIN uniqueness within restaurant', () => {
    it('two staff in same restaurant can have the same PIN (collision accepted per TDD §17a)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');

      const samePIN = '1234';

      const staff1 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantAId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 1', pin: samePIN })
        .expect(201);

      const staff2 = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantAId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff 2', pin: samePIN })
        .expect(201);

      expect(staff1.body.id).not.toBe(staff2.body.id);

      // Both staff exist with same PIN
      const s1 = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: staff1.body.id } }),
      );
      const s2 = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        await prisma.staff.findUnique({ where: { id: staff2.body.id } }),
      );

      expect(s1).not.toBeNull();
      expect(s2).not.toBeNull();
      // PINs hash to different values (bcrypt randomness)
      expect(s1?.pinHash).not.toBe(s2?.pinHash);
    });

    it('same PIN can exist in different restaurants', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantAId = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantBId = await createRestaurant(owner.accessToken, 'Restaurant B');

      const samePIN = '1234';

      const staffA = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantAId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff A', pin: samePIN })
        .expect(201);

      const staffB = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantBId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staff B', pin: samePIN })
        .expect(201);

      expect(staffA.body.id).not.toBe(staffB.body.id);
    });
  });
});
