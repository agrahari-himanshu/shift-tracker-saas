import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §8/§9/§15 — `timelog-correction` and `device-trust`-adjacent e2e coverage for the
 * `timelogs` module's kiosk punch + manual-correction endpoints.
 */
describe('timelogs (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    await prisma.feature.upsert({
      where: { key: 'DEVICE_AUTH_TOKENS' },
      create: { key: 'DEVICE_AUTH_TOKENS', description: 'test', defaultEnabled: false },
      update: { defaultEnabled: false },
    });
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

  async function createStaff(accessToken: string, restaurantId: string, name = 'Staffer', pin = '1234') {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, pin })
      .expect(201);
    return res.body.id as string;
  }

  // `async () => { ...; return await ...; }` — not a plain arrow synchronously returning the
  // promise — see `DevicesService.redeemEnrollmentCode`'s identical comment on this ALS gotcha.
  async function enableDeviceAuth(companyId: string, userId: string) {
    await tenantContextStorage.run({ companyId }, async () => {
      return await prisma.companyFeatureFlag.create({
        data: { companyId, featureKey: 'DEVICE_AUTH_TOKENS', enabled: true, updatedByUserId: userId },
      });
    });
  }

  async function enrollDevice(ownerAccessToken: string, restaurantId: string): Promise<string> {
    const codeRes = await request(app.getHttpServer())
      .post('/devices/enrollment-codes')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ restaurantId })
      .expect(201);
    const redeemRes = await request(app.getHttpServer()).post('/devices/redeem').send({ code: codeRes.body.code }).expect(201);
    return redeemRes.body.deviceToken as string;
  }

  async function setup() {
    const owner = await signup('owner@example.com', 'Company A');
    const restaurantId = await createRestaurant(owner.accessToken);
    await enableDeviceAuth(owner.companyId, owner.userId);
    const staffId = await createStaff(owner.accessToken, restaurantId, 'Staffer', '1234');
    const deviceToken = await enrollDevice(owner.accessToken, restaurantId);
    return { owner, restaurantId, staffId, deviceToken };
  }

  describe('POST /staff/:staffId/clock-in', () => {
    it('creates an open TimeLog for a correct PIN', async () => {
      const { staffId, deviceToken, restaurantId } = await setup();

      const res = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-in`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      expect(res.body.staffId).toBe(staffId);
      expect(res.body.restaurantId).toBe(restaurantId);
      expect(res.body.clockOutAt).toBeNull();
      expect(res.body.paidMinutes).toBeNull();

      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'TimeLog', action: 'timelog.clock_in' } });
      expect(auditRows).toHaveLength(1);
    });

    it('rejects a wrong PIN (401), never trusting the device token alone', async () => {
      const { staffId, deviceToken } = await setup();

      await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-in`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '9999' })
        .expect(401);
    });

    it('409s a second clock-in while one is already open (uniq_one_open_timelog_per_staff)', async () => {
      const { staffId, deviceToken } = await setup();

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(409);
    });

    it('404s (not 401/403) for a staff id belonging to a different restaurant on this device', async () => {
      const { deviceToken, owner } = await setup();
      const restaurant2 = await createRestaurant(owner.accessToken, 'Other Location');
      const staffFromOtherRestaurant = await createStaff(owner.accessToken, restaurant2, 'Other Staffer', '5678');

      await request(app.getHttpServer())
        .post(`/staff/${staffFromOtherRestaurant}/clock-in`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '5678' })
        .expect(404);
    });
  });

  describe('POST /staff/:staffId/clock-out — payroll adjustment engine (TDD §8.1/§8.2)', () => {
    it('with no policy configured, paidMinutes = raw worked minutes ("no adjustment", §8.2)', async () => {
      const { staffId, deviceToken, owner } = await setup();

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      // Backdate clockInAt so the shift has a real, deterministic duration for the assertion.
      // A direct Prisma call outside of any HTTP request has no AsyncLocalStorage tenant
      // context of its own — `tenantContextStorage.run` supplies the companyId the fail-closed
      // middleware requires, exactly like `runWithTenantContext` elsewhere in this test suite.
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.timeLog.updateMany({
          where: { staffId, clockOutAt: null },
          data: { clockInAt: new Date(Date.now() - 125 * 60_000) },
        });
      });

      const res = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      expect(res.body.paidMinutes).toBeGreaterThanOrEqual(124);
      expect(res.body.paidMinutes).toBeLessThanOrEqual(126);
      expect(res.body.breakMinutes).toBe(0);
      expect(res.body.adjustmentPolicySnapshot).toBeNull();
      expect(res.body.clockOutAt).not.toBeNull();
    });

    it('Restaurant-scope policy overrides a Company-scope policy entirely (§8.2 resolution order)', async () => {
      const { staffId, deviceToken, restaurantId, owner } = await setup();

      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.payrollAdjustmentPolicy.create({
          data: {
            scope: 'COMPANY',
            companyId: owner.companyId,
            roundingIncrementMinutes: 30,
            roundingDirection: 'UP',
          },
        });
        await prisma.payrollAdjustmentPolicy.create({
          data: {
            scope: 'RESTAURANT',
            companyId: owner.companyId,
            restaurantId,
            roundingIncrementMinutes: 15,
            roundingDirection: 'UP',
          },
        });
      });

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.timeLog.updateMany({
          where: { staffId, clockOutAt: null },
          data: { clockInAt: new Date(Date.now() - 46 * 60_000) }, // 46 min: 15-min UP -> 60; 30-min UP -> 60 too, so assert the snapshot's own scope instead
        });
      });

      const res = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      expect(res.body.adjustmentPolicySnapshot.resolvedScope).toBe('RESTAURANT');
      expect(res.body.adjustmentPolicySnapshot.roundingIncrementMinutes).toBe(15);
    });

    it('auto-deduct never stacks on top of an explicit break (§8.1 step 3)', async () => {
      const { staffId, deviceToken, restaurantId, owner } = await setup();

      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.payrollAdjustmentPolicy.create({
          data: {
            scope: 'RESTAURANT',
            companyId: owner.companyId,
            restaurantId,
            autoDeductBreakMinutes: 60,
            autoDeductBreakThresholdMinutes: 300,
          },
        });
      });

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.timeLog.updateMany({ where: { staffId, clockOutAt: null }, data: { clockInAt: new Date(Date.now() - 480 * 60_000) } });
      });

      await request(app.getHttpServer()).post(`/staff/${staffId}/break-start`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      // Multiple-breaks-per-shift (TDD §8.1 revision note, 2026-09-24): breakStartAt/breakEndAt
      // moved from flat TimeLog columns onto a child `Break` row — backdate via that relation now.
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.break.updateMany({
          where: { timeLog: { staffId, clockOutAt: null } },
          data: { breakStartAt: new Date(Date.now() - 230 * 60_000) },
        });
      });
      await request(app.getHttpServer()).post(`/staff/${staffId}/break-end`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.break.updateMany({
          where: { timeLog: { staffId, clockOutAt: null } },
          data: { breakEndAt: new Date(Date.now() - 200 * 60_000) },
        });
      });

      const res = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      // Explicit break ~30 min, NOT 30+60=90, and NOT replaced by the 60-min auto-deduct.
      expect(res.body.breakMinutes).toBeGreaterThanOrEqual(29);
      expect(res.body.breakMinutes).toBeLessThanOrEqual(31);
    });

    it('404s clock-out with no open TimeLog for this staff member', async () => {
      const { staffId, deviceToken } = await setup();

      await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(404);
    });
  });

  describe('break-start/break-end state conflicts (§8)', () => {
    it('409s a second break-start on the same open shift', async () => {
      const { staffId, deviceToken } = await setup();
      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await request(app.getHttpServer()).post(`/staff/${staffId}/break-start`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      await request(app.getHttpServer())
        .post(`/staff/${staffId}/break-start`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(409);
    });

    it('409s break-end when no break is in progress', async () => {
      const { staffId, deviceToken } = await setup();
      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      await request(app.getHttpServer())
        .post(`/staff/${staffId}/break-end`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(409);
    });
  });

  describe('PATCH /timelogs/:id/correct (TDD §8.3, `timelog-correction`)', () => {
    it('recomputes paidMinutes from corrected times and preserves the pre-correction row via history', async () => {
      const { staffId, deviceToken, owner } = await setup();

      const clockInRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-in`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);
      const originalClockInAt = clockInRes.body.clockInAt;

      const clockOutRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);
      const timeLogId = clockOutRes.body.id;

      const correctedClockOutAt = new Date(new Date(originalClockInAt).getTime() + 120 * 60_000).toISOString();
      const correctRes = await request(app.getHttpServer())
        .patch(`/timelogs/${timeLogId}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ clockOutAt: correctedClockOutAt, reason: 'Staff forgot to clock out; confirmed with manager verbally.' })
        .expect(200);

      expect(correctRes.body.paidMinutes).toBe(120);

      const history = await request(app.getHttpServer())
        .get(`/timelogs/${timeLogId}/history`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      const correctionEntry = history.body.find((e: { action: string }) => e.action === 'timelog.corrected');
      expect(correctionEntry).toBeDefined();
      expect(correctionEntry.metadata.reason).toContain('forgot to clock out');
      expect(correctionEntry.metadata.before.clockOutAt).not.toBe(correctedClockOutAt);
    });

    it('rejects a correction with no reason (400)', async () => {
      const { staffId, deviceToken, owner } = await setup();
      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      const clockOutRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/timelogs/${clockOutRes.body.id}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ clockOutAt: new Date().toISOString() })
        .expect(400);
    });

    it('404s (not 403) a correction attempted from a different company', async () => {
      const { staffId, deviceToken } = await setup();
      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      const clockOutRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-out`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      const ownerB = await signup('owner-b@example.com', 'Company B');
      await request(app.getHttpServer())
        .patch(`/timelogs/${clockOutRes.body.id}/correct`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ clockOutAt: new Date().toISOString(), reason: 'trying to peek at another company' })
        .expect(404);
    });

    /**
     * TDD §8.4 revision note (product-owner, 2026-09-09): `autoClosedAt` is a live "still needs
     * manager correction" flag, not a permanent historical marker. Seeds a TimeLog directly as
     * the safety-net auto-close job would have left it (`clockOutAt`/`autoClosedAt` both set,
     * bypassing a real 16h wait) rather than re-running `AbandonedShiftHandler.runAutoClose`.
     */
    async function seedAutoClosedTimeLog(companyId: string, restaurantId: string, staffId: string) {
      const clockInAt = new Date(Date.now() - 17 * 60 * 60_000);
      const clockOutAt = new Date(clockInAt.getTime() + 16 * 60 * 60_000);
      return tenantContextStorage.run({ companyId }, async () =>
        prisma.timeLog.create({
          data: {
            companyId,
            restaurantId,
            staffId,
            clockInAt,
            clockOutAt,
            paidMinutes: 16 * 60,
            autoClosedAt: new Date(),
          },
        }),
      );
    }

    it('clears autoClosedAt when a correction supplies a real corrected clockOutAt', async () => {
      const { owner, restaurantId, staffId } = await setup();
      const timeLog = await seedAutoClosedTimeLog(owner.companyId, restaurantId, staffId);

      const correctedClockOutAt = new Date(timeLog.clockInAt.getTime() + 8 * 60 * 60_000).toISOString();
      const res = await request(app.getHttpServer())
        .patch(`/timelogs/${timeLog.id}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ clockOutAt: correctedClockOutAt, reason: 'Manager confirmed the actual clock-out time with staff.' })
        .expect(200);

      expect(res.body.autoClosedAt).toBeNull();
    });

    it('leaves autoClosedAt set when a correction only touches break times (clockOutAt omitted)', async () => {
      const { owner, restaurantId, staffId } = await setup();
      const timeLog = await seedAutoClosedTimeLog(owner.companyId, restaurantId, staffId);

      const breakStartAt = new Date(timeLog.clockInAt.getTime() + 60 * 60_000).toISOString();
      const breakEndAt = new Date(timeLog.clockInAt.getTime() + 90 * 60_000).toISOString();
      const res = await request(app.getHttpServer())
        .patch(`/timelogs/${timeLog.id}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ breaks: [{ breakStartAt, breakEndAt }], reason: 'Adding the break the staff member actually took.' })
        .expect(200);

      expect(res.body.autoClosedAt).not.toBeNull();
    });

    it('clears autoClosedAt when a correction explicitly reopens the shift (clockOutAt: null)', async () => {
      const { owner, restaurantId, staffId } = await setup();
      const timeLog = await seedAutoClosedTimeLog(owner.companyId, restaurantId, staffId);

      const res = await request(app.getHttpServer())
        .patch(`/timelogs/${timeLog.id}/correct`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ clockOutAt: null, reason: 'Staff is still clocked in; the safety-net close was premature.' })
        .expect(200);

      expect(res.body.clockOutAt).toBeNull();
      expect(res.body.autoClosedAt).toBeNull();
    });
  });

  describe('GET /restaurants/:restaurantId/timelogs', () => {
    it('lists only own-restaurant TimeLogs', async () => {
      const { staffId, deviceToken, restaurantId, owner } = await setup();
      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      const list = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/timelogs`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(list.body).toHaveLength(1);
      expect(list.body[0].staffId).toBe(staffId);
    });

    it('404s (not 403) for a cross-tenant restaurant id', async () => {
      const { restaurantId } = await setup();
      const ownerB = await signup('owner-b@example.com', 'Company B');

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/timelogs`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });
  });
});
