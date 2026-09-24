import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §3/§8.3 (2026-09-24 revision note, "payroll period locking") — e2e coverage for
 * `POST /restaurants/:id/payroll-periods`, `POST /payroll-periods/:id/lock`,
 * `POST /payroll-periods/:id/reopen`, and the lock-check guard on
 * `PATCH /timelogs/:id/correct`. Per this repo's convention, this file is written to run
 * directly against a real dockerized Postgres — it is not gated on the full e2e suite passing.
 */
describe('payroll-periods (e2e)', () => {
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
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string, userId: decoded.sub as string };
  }

  async function createRestaurant(accessToken: string, name = 'Main Location') {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    return res.body.id as string;
  }

  async function createPeriod(accessToken: string, restaurantId: string, periodStart: string, periodEnd: string) {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/payroll-periods`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ periodStart, periodEnd })
      .expect(201);
    return res.body.id as string;
  }

  describe('GET /restaurants/:id/payroll-periods', () => {
    it('lists periods for the restaurant ordered periodStart desc, and 404s a cross-tenant restaurant id', async () => {
      const owner = await signup('owner-list1@example.com', 'Company List A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const periodId1 = await createPeriod(owner.accessToken, restaurantId, '2026-05-01T00:00:00.000Z', '2026-05-15T00:00:00.000Z');
      const periodId2 = await createPeriod(owner.accessToken, restaurantId, '2026-06-01T00:00:00.000Z', '2026-06-15T00:00:00.000Z');

      const res = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/payroll-periods`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);
      expect(res.body.map((p: { id: string }) => p.id)).toEqual([periodId2, periodId1]);

      // A different company's owner requesting this restaurant's periods 404s — cross-tenant
      // access to an existing resource is never disclosed via a 403 or an empty array (TDD §4.3),
      // matching `RestaurantPayrollPolicyController`/`TimeLogsController#listForRestaurant`'s
      // existing convention for this exact scenario.
      const otherOwner = await signup('owner-list2@example.com', 'Company List B');
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/payroll-periods`)
        .set('Authorization', `Bearer ${otherOwner.accessToken}`)
        .expect(404);
    });

    it('filters to the period covering ?coveringDate=<ISO date> (periodStart <= date < periodEnd)', async () => {
      const owner = await signup('owner-list3@example.com', 'Company List C');
      const restaurantId = await createRestaurant(owner.accessToken);
      await createPeriod(owner.accessToken, restaurantId, '2026-07-01T00:00:00.000Z', '2026-07-15T00:00:00.000Z');
      const periodId2 = await createPeriod(owner.accessToken, restaurantId, '2026-07-15T00:00:00.000Z', '2026-08-01T00:00:00.000Z');

      const res = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/payroll-periods`)
        .query({ coveringDate: '2026-07-20T00:00:00.000Z' })
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(periodId2);
    });
  });

  describe('POST /restaurants/:id/payroll-periods', () => {
    it('creates an OPEN period and writes an audit row', async () => {
      const owner = await signup('owner1@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);

      const periodId = await createPeriod(owner.accessToken, restaurantId, '2026-01-01T00:00:00.000Z', '2026-01-15T00:00:00.000Z');

      const rows = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.payrollPeriod.findMany({ where: { id: periodId } }),
      );
      expect(rows[0].status).toBe('OPEN');

      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'PayrollPeriod', action: 'payroll_period.created' } });
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].entityId).toBe(periodId);
    });
  });

  describe('lock / reopen / re-lock round trip (TDD §8.3)', () => {
    it('lock sets status+lockedAt+lockedByUserId+audit row; reopen sets OPEN+reopenedAt+reopenedByUserId+needsReexport=true+audit row; re-lock clears needsReexport+audit row', async () => {
      const owner = await signup('owner2@example.com', 'Company B');
      const restaurantId = await createRestaurant(owner.accessToken);
      const periodId = await createPeriod(owner.accessToken, restaurantId, '2026-02-01T00:00:00.000Z', '2026-02-15T00:00:00.000Z');

      const lockRes = await request(app.getHttpServer())
        .post(`/payroll-periods/${periodId}/lock`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);
      expect(lockRes.body.status).toBe('LOCKED');
      expect(lockRes.body.lockedAt).toBeTruthy();
      expect(lockRes.body.lockedByUserId).toBe(owner.userId);
      expect(lockRes.body.needsReexport).toBe(false);

      let auditRows = await prisma.auditLog.findMany({ where: { entityType: 'PayrollPeriod', action: 'payroll_period.locked' } });
      expect(auditRows).toHaveLength(1);

      const reopenRes = await request(app.getHttpServer())
        .post(`/payroll-periods/${periodId}/reopen`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);
      expect(reopenRes.body.status).toBe('OPEN');
      expect(reopenRes.body.reopenedAt).toBeTruthy();
      expect(reopenRes.body.reopenedByUserId).toBe(owner.userId);
      expect(reopenRes.body.needsReexport).toBe(true);

      auditRows = await prisma.auditLog.findMany({ where: { entityType: 'PayrollPeriod', action: 'payroll_period.reopened' } });
      expect(auditRows).toHaveLength(1);

      const relockRes = await request(app.getHttpServer())
        .post(`/payroll-periods/${periodId}/lock`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);
      expect(relockRes.body.status).toBe('LOCKED');
      expect(relockRes.body.needsReexport).toBe(false);

      auditRows = await prisma.auditLog.findMany({ where: { entityType: 'PayrollPeriod', action: 'payroll_period.locked' } });
      expect(auditRows).toHaveLength(2);
    });

    it('lock/reopen are OWNER only (403 for MANAGER)', async () => {
      const owner = await signup('owner3@example.com', 'Company C');
      const restaurantId = await createRestaurant(owner.accessToken);
      const periodId = await createPeriod(owner.accessToken, restaurantId, '2026-03-01T00:00:00.000Z', '2026-03-15T00:00:00.000Z');

      const rawToken = `raw-manager3-${Math.random()}`;
      await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.invite.create({
          data: {
            companyId: owner.companyId,
            restaurantId,
            invitedEmail: 'manager3@example.com',
            tokenHash: createHash('sha256').update(rawToken).digest('hex'),
            role: 'MANAGER',
            invitedByUserId: owner.userId,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        }),
      );
      await request(app.getHttpServer())
        .post(`/invites/${rawToken}/accept`)
        .send({ password: 'password-123456' })
        .expect(200);
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'manager3@example.com', password: 'password-123456' })
        .expect(200);
      const managerAccessToken = loginRes.body.accessToken as string;

      await request(app.getHttpServer())
        .post(`/payroll-periods/${periodId}/lock`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .expect(403);
    });
  });

  describe('PATCH /timelogs/:id/correct — payroll period lock-check guard (TDD §8.3)', () => {
    async function createStaff(accessToken: string, restaurantId: string, name = 'Staffer', pin = '1234') {
      const res = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name, pin })
        .expect(201);
      return res.body.id as string;
    }

    it('refuses a correction (409) against a TimeLog inside a LOCKED period, and succeeds once reopened', async () => {
      const owner = await signup('owner4@example.com', 'Company D');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId);

      // Directly write a closed TimeLog for a fixed clockInAt (bypassing the kiosk device-auth
      // flow, which is orthogonal to this guard clause) so it falls inside a period we control.
      const clockInAt = new Date('2026-04-05T09:00:00.000Z');
      const clockOutAt = new Date('2026-04-05T17:00:00.000Z');
      const timeLog = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.create({
          data: { restaurantId, companyId: owner.companyId, staffId, clockInAt, clockOutAt, paidMinutes: 480, breakMinutes: 0 },
        }),
      );

      const periodId = await createPeriod(owner.accessToken, restaurantId, '2026-04-01T00:00:00.000Z', '2026-04-30T00:00:00.000Z');
      await request(app.getHttpServer())
        .post(`/payroll-periods/${periodId}/lock`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/timelogs/${timeLog.id}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ clockOutAt: new Date('2026-04-05T18:00:00.000Z').toISOString(), reason: 'Correcting clock-out time.' })
        .expect(409);

      await request(app.getHttpServer())
        .post(`/payroll-periods/${periodId}/reopen`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/timelogs/${timeLog.id}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ clockOutAt: new Date('2026-04-05T18:00:00.000Z').toISOString(), reason: 'Correcting clock-out time.' })
        .expect(200);
    });
  });
});
