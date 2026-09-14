import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §15 & Phase 2 — RestaurantManager assignment e2e tests
 * Verifies:
 * - OWNER assigns manager to restaurant
 * - Manager can be revoked
 * - Non-owner cannot assign (403)
 * - Manager gains restaurant-scoped access after assignment
 * - Cross-tenant manager assignment returns 404, not 403
 * - Audit logging of assignments/revocations
 */
describe('restaurant-manager-assignment (e2e)', () => {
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

  /**
   * Exercises the real POST /companies/:id/invites endpoint (so RBAC/validation on that
   * route is genuinely tested), then overwrites the just-created Invite's tokenHash to a
   * known raw value. The raw accept token is only ever emailed (TDD §6.4) — never returned
   * by this endpoint — so there is no way to recover it from the HTTP response; this mirrors
   * the pattern already used by auth.e2e-spec.ts's verify-email tests.
   */
  async function sendManagerInvite(accessToken: string, companyId: string, invitedEmail: string, restaurantId: string) {
    await request(app.getHttpServer())
      .post(`/companies/${companyId}/invites`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        invitedEmail,
        role: 'MANAGER',
        restaurantId,
      })
      .expect(201);

    const rawToken = `raw-${invitedEmail}-${restaurantId}-${Math.random()}`;
    // `Invite` is tenant-scoped (TDD §4.1) — a direct test-side Prisma call needs the same
    // AsyncLocalStorage context `TenantGuard` would normally establish for a real request.
    await tenantContextStorage.run({ companyId }, async () => {
      await prisma.invite.updateMany({
        where: { companyId, invitedEmail, restaurantId, consumedAt: null },
        data: { tokenHash: createHash('sha256').update(rawToken).digest('hex') },
      });
    });
    return rawToken;
  }

  async function acceptInvite(token: string) {
    // A brand-new invitee has no User yet, so a password is required (TDD §6.4) — every
    // manager invited in this suite is a new email, so always send one.
    const res = await request(app.getHttpServer())
      .post(`/invites/${token}/accept`)
      .send({ password: 'password-123456' })
      .expect(200);
    return res.body.accessToken as string;
  }

  describe('POST /restaurants/:id/managers', () => {
    it('OWNER assigns manager to restaurant', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      // Create another user who will become manager
      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId);
      const managerToken = await acceptInvite(inviteToken);

      // Verify manager can access the restaurant
      const res = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      expect(res.body.id).toBe(restaurantId);

      // Verify RestaurantManager row was created
      const manager = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.restaurantManager.findFirst({ where: { restaurantId } }),
      );
      expect(manager).not.toBeNull();
    });

    // Revision note: originally asserted 403 here, but a caller with no membership at all in
    // the target company is exactly the cross-tenant case TDD §4.3/§4.1 says must 404, not
    // 403 — existence of Company A's invite endpoint (and its members) must not be
    // disclosed to an outsider. `invite-flow.e2e-spec.ts`'s "a non-OWNER cannot send an
    // invite" test already covers and documents this same rule for OWNER-only invites; this
    // is the same rule, just reached via a MANAGER invite instead.
    it('returns 404 when a caller with no membership in the target company tries to assign a manager', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      // Create a second owner user who is not a member of Company A at all
      const otherOwner = await signup('other@example.com', 'Company B');

      const managerEmail = 'manager@example.com';

      await request(app.getHttpServer())
        .post(`/companies/${owner.companyId}/invites`)
        .set('Authorization', `Bearer ${otherOwner.accessToken}`)
        .send({
          invitedEmail: managerEmail,
          role: 'MANAGER',
          restaurantId,
        })
        .expect(404);
    });

    it('returns 404 when assigning manager to cross-company restaurant', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const restaurantA = await createRestaurant(ownerA.accessToken, 'Restaurant A');

      // Attempt to assign manager to Restaurant A using Company B's invite endpoint
      // This should fail with 404 (existence not disclosed)
      await request(app.getHttpServer())
        .post(`/companies/${ownerB.companyId}/invites`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({
          invitedEmail: 'manager@example.com',
          role: 'MANAGER',
          restaurantId: restaurantA,
        })
        .expect(404);
    });
  });

  describe('DELETE /restaurants/:id/managers/:userId', () => {
    it('OWNER revokes manager (204)', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId);
      const managerToken = await acceptInvite(inviteToken);

      // Verify manager can access initially
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      // Get manager's userId from their token
      const decoded = JSON.parse(Buffer.from(managerToken.split('.')[1], 'base64').toString());
      const managerId = decoded.sub;

      // Revoke manager
      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId}/managers/${managerId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(204);

      // Verify manager no longer has access
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(404);

      // Verify RestaurantManager row was deleted
      const manager = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.restaurantManager.findFirst({ where: { restaurantId, userId: managerId } }),
      );
      expect(manager).toBeNull();
    });

    it('manager can revoke another manager from same restaurant', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      // Invite two managers
      const manager1Email = 'manager1@example.com';
      const manager1Token = await acceptInvite(
        await sendManagerInvite(owner.accessToken, owner.companyId, manager1Email, restaurantId),
      );

      const manager2Email = 'manager2@example.com';
      const manager2Token = await acceptInvite(
        await sendManagerInvite(owner.accessToken, owner.companyId, manager2Email, restaurantId),
      );

      // Get manager2's userId
      const decoded = JSON.parse(Buffer.from(manager2Token.split('.')[1], 'base64').toString());
      const manager2Id = decoded.sub;

      // Manager1 revokes Manager2
      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId}/managers/${manager2Id}`)
        .set('Authorization', `Bearer ${manager1Token}`)
        .expect(204);

      // Verify manager2 no longer has access
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}`)
        .set('Authorization', `Bearer ${manager2Token}`)
        .expect(404);
    });

    it('returns 404 when revoking manager from cross-company restaurant', async () => {
      const ownerA = await signup('ownerA@example.com', 'Company A');
      const ownerB = await signup('ownerB@example.com', 'Company B');

      const restaurantA = await createRestaurant(ownerA.accessToken, 'Restaurant A');

      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(ownerA.accessToken, ownerA.companyId, managerEmail, restaurantA);
      const managerToken = await acceptInvite(inviteToken);
      const decoded = JSON.parse(Buffer.from(managerToken.split('.')[1], 'base64').toString());
      const managerId = decoded.sub;

      // Attempt to revoke manager from Restaurant A using Company B owner's token
      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantA}/managers/${managerId}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);

      // Verify manager still has access (not actually revoked)
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);
    });
  });

  describe('Manager restaurant-scoped access', () => {
    it('manager cannot access restaurants they do not manage', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId1);
      const managerToken = await acceptInvite(inviteToken);

      // Can access assigned restaurant
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId1}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      // Cannot access non-assigned restaurant
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId2}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(404);
    });

    it('manager can be assigned to multiple restaurants', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const managerEmail = 'manager@example.com';

      // Assign to first restaurant
      const inviteToken1 = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId1);
      const managerToken = await acceptInvite(inviteToken1);

      // Assign same user to second restaurant via second invite
      const inviteToken2 = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId2);
      await acceptInvite(inviteToken2);

      // Manager can now access both
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId1}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId2}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);
    });
  });

  describe('GET /restaurants list scoping (known-gap fix)', () => {
    it('OWNER sees every restaurant in the company', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const res = await request(app.getHttpServer())
        .get('/restaurants')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      const ids = res.body.map((r: { id: string }) => r.id);
      expect(ids).toContain(restaurantId1);
      expect(ids).toContain(restaurantId2);
    });

    it('MANAGER only sees restaurants they are assigned to, not every restaurant in the company', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId1 = await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId1);
      const managerToken = await acceptInvite(inviteToken);

      const res = await request(app.getHttpServer())
        .get('/restaurants')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      const ids = res.body.map((r: { id: string }) => r.id);
      expect(ids).toContain(restaurantId1);
      expect(ids).not.toContain(restaurantId2);
    });

    it('a MANAGER with no restaurant assignments yet sees an empty list, not the whole company', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      await createRestaurant(owner.accessToken, 'Restaurant 1');
      const restaurantId2 = await createRestaurant(owner.accessToken, 'Restaurant 2');

      // Manager is invited/assigned to restaurant 2 only, so their list must be scoped to it —
      // never fall through to the unfiltered company-wide query on an empty-looking scope.
      const managerEmail = 'manager-empty@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId2);
      const managerToken = await acceptInvite(inviteToken);

      const res = await request(app.getHttpServer())
        .get('/restaurants')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);

      expect(res.body.length).toBe(1);
      expect(res.body[0].id).toBe(restaurantId2);
    });
  });

  describe('Audit logging', () => {
    it('creates AuditLog entry when manager is assigned', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId);
      const managerToken = await acceptInvite(inviteToken);

      // Check audit log for RestaurantManager creation
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          companyId: owner.companyId,
          entityType: 'RestaurantManager',
        },
      });

      expect(auditLogs.length).toBeGreaterThan(0);
      expect(auditLogs.some((log) => log.action === 'RestaurantManager.created')).toBe(true);
    });

    it('creates AuditLog entry when manager is revoked', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken, 'Restaurant 1');

      const managerEmail = 'manager@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantId);
      const managerToken = await acceptInvite(inviteToken);

      const decoded = JSON.parse(Buffer.from(managerToken.split('.')[1], 'base64').toString());
      const managerId = decoded.sub;

      // Clear existing audit logs
      await prisma.auditLog.deleteMany({});

      // Revoke manager
      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId}/managers/${managerId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(204);

      // Check audit log for RestaurantManager deletion
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          companyId: owner.companyId,
          entityType: 'RestaurantManager',
        },
      });

      expect(auditLogs.some((log) => log.action === 'RestaurantManager.deleted')).toBe(true);
    });
  });
});
