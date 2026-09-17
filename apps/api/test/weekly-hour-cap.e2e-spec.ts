import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';
import { startOfWeekInTimezone } from '../src/common/time/restaurant-time';

/**
 * TDD §8.5 — weekly hour cap enforcement, checked at `POST /staff/:staffId/clock-out`
 * (`TimeLogsService.clockOut`). A cap breach is a visibility signal only — `timelog.
 * weekly_cap_alert` audit row + `timelog.weekly_cap_alert` WS emit — it never alters
 * `paidMinutes` or blocks the clock-out (§1's "one real value, never hidden" principle).
 */
describe('weekly-hour-cap (e2e)', () => {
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

  async function createRestaurant(accessToken: string, name = 'Main Location') {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    return res.body.id as string;
  }

  async function createStaff(accessToken: string, restaurantId: string, pin: string, weeklyHourCap?: number) {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Staffer', pin, ...(weeklyHourCap !== undefined ? { weeklyHourCap } : {}) })
      .expect(201);
    return res.body.id as string;
  }

  async function enableDeviceAuth(companyId: string, userId: string) {
    await tenantContextStorage.run({ companyId }, async () => {
      await prisma.companyFeatureFlag.create({
        data: { companyId, featureKey: 'DEVICE_AUTH_TOKENS', enabled: true, updatedByUserId: userId },
      });
    });
  }

  beforeEach(async () => {
    await prisma.feature.upsert({
      where: { key: 'DEVICE_AUTH_TOKENS' },
      create: { key: 'DEVICE_AUTH_TOKENS', description: 'test', defaultEnabled: false },
      update: { defaultEnabled: false },
    });
  });

  async function enrollDevice(ownerAccessToken: string, restaurantId: string): Promise<string> {
    const codeRes = await request(app.getHttpServer())
      .post('/devices/enrollment-codes')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ restaurantId })
      .expect(201);
    const redeemRes = await request(app.getHttpServer()).post('/devices/redeem').send({ code: codeRes.body.code }).expect(201);
    return redeemRes.body.deviceToken as string;
  }

  /**
   * Seeds a closed TimeLog (already-computed paidMinutes) `daysAgo` days before "now", clamped
   * to never fall before the current restaurant-local week's Monday-00:00 start — this keeps
   * the normal "N days ago" backdating pattern used throughout this test suite (e.g.
   * `timelogs.e2e-spec.ts`) while still guaranteeing the fixture lands inside
   * `getWeekToDatePaidMinutes`'s window even if the suite happens to run very early Monday
   * restaurant-local time.
   */
  async function seedClosedTimeLog(companyId: string, restaurantId: string, staffId: string, paidMinutes: number, daysAgo: number) {
    const weekStart = startOfWeekInTimezone(new Date(), 'America/New_York');
    let clockInAt = new Date(Date.now() - daysAgo * 24 * 60 * 60_000 - paidMinutes * 60_000);
    if (clockInAt.getTime() < weekStart.getTime()) {
      clockInAt = new Date(weekStart.getTime() + 60_000);
    }
    const clockOutAt = new Date(clockInAt.getTime() + paidMinutes * 60_000);
    return tenantContextStorage.run({ companyId }, async () =>
      prisma.timeLog.create({
        data: { companyId, restaurantId, staffId, clockInAt, clockOutAt, paidMinutes, breakMinutes: 0 },
      }),
    );
  }

  async function setup(weeklyHourCap?: number) {
    const owner = await signup('owner@example.com', 'Company A');
    const restaurantId = await createRestaurant(owner.accessToken);
    const decoded = JSON.parse(Buffer.from(owner.accessToken.split('.')[1], 'base64').toString());
    await enableDeviceAuth(owner.companyId, decoded.sub);
    const staffId = await createStaff(owner.accessToken, restaurantId, '1234', weeklyHourCap);
    const deviceToken = await enrollDevice(owner.accessToken, restaurantId);
    return { owner, restaurantId, staffId, deviceToken };
  }

  it('fires timelog.weekly_cap_alert + AuditLog when the clock-out pushes week-to-date paid minutes to/over the cap, and leaves paidMinutes on prior TimeLogs completely unchanged', async () => {
    const weeklyHourCap = 40; // 2400 minutes
    const { owner, restaurantId, staffId, deviceToken } = await setup(weeklyHourCap);

    // Seed 39 hours (2340 min) already worked earlier this restaurant-local week.
    const priorTimeLog = await seedClosedTimeLog(owner.companyId, restaurantId, staffId, 39 * 60, 1);
    const priorPaidMinutesBefore = priorTimeLog.paidMinutes;

    // Clock in now, backdate clockInAt so this shift alone is 61 minutes — pushes week-to-date
    // to 2340 + 61 = 2401 >= 2400 (the cap), which is the exact boundary condition (>=).
    await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
    await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
      await prisma.timeLog.updateMany({
        where: { staffId, clockOutAt: null },
        data: { clockInAt: new Date(Date.now() - 61 * 60_000) },
      });
    });

    const clockOutRes = await request(app.getHttpServer())
      .post(`/staff/${staffId}/clock-out`)
      .set('Authorization', `Bearer ${deviceToken}`)
      .send({ pin: '1234' })
      .expect(201);

    expect(clockOutRes.body.paidMinutes).toBeGreaterThanOrEqual(60);
    expect(clockOutRes.body.paidMinutes).toBeLessThanOrEqual(62);

    const auditRows = await prisma.auditLog.findMany({
      where: { entityType: 'TimeLog', entityId: clockOutRes.body.id, action: 'timelog.weekly_cap_alert' },
    });
    expect(auditRows).toHaveLength(1);
    expect((auditRows[0].metadata as { staffId: string; weeklyHourCap: number }).staffId).toBe(staffId);
    expect((auditRows[0].metadata as { staffId: string; weeklyHourCap: number }).weeklyHourCap).toBe(weeklyHourCap);

    // paidMinutes on the prior (already-closed) TimeLog must be untouched by the cap check.
    const priorTimeLogAfter = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
      prisma.timeLog.findUniqueOrThrow({ where: { id: priorTimeLog.id } }),
    );
    expect(priorTimeLogAfter.paidMinutes).toBe(priorPaidMinutesBefore);
  });

  it('does not fire an alert when week-to-date + this shift stays under the cap', async () => {
    const weeklyHourCap = 40; // 2400 minutes
    const { owner, restaurantId, staffId, deviceToken } = await setup(weeklyHourCap);

    // Only 10 hours worked so far this week; this shift is short — nowhere near the cap.
    await seedClosedTimeLog(owner.companyId, restaurantId, staffId, 10 * 60, 1);

    await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
    await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
      await prisma.timeLog.updateMany({ where: { staffId, clockOutAt: null }, data: { clockInAt: new Date(Date.now() - 30 * 60_000) } });
    });

    const clockOutRes = await request(app.getHttpServer())
      .post(`/staff/${staffId}/clock-out`)
      .set('Authorization', `Bearer ${deviceToken}`)
      .send({ pin: '1234' })
      .expect(201);

    const auditRows = await prisma.auditLog.findMany({
      where: { entityType: 'TimeLog', entityId: clockOutRes.body.id, action: 'timelog.weekly_cap_alert' },
    });
    expect(auditRows).toHaveLength(0);
  });

  it('never fires when weeklyHourCap is unset/null on the staff record, even with a very high week-to-date total', async () => {
    const { owner, restaurantId, staffId, deviceToken } = await setup(undefined); // no cap set

    // 100 hours already worked this week — would breach almost any real cap, but there is none.
    await seedClosedTimeLog(owner.companyId, restaurantId, staffId, 100 * 60, 1);

    await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
    await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
      await prisma.timeLog.updateMany({ where: { staffId, clockOutAt: null }, data: { clockInAt: new Date(Date.now() - 600 * 60_000) } });
    });

    const clockOutRes = await request(app.getHttpServer())
      .post(`/staff/${staffId}/clock-out`)
      .set('Authorization', `Bearer ${deviceToken}`)
      .send({ pin: '1234' })
      .expect(201);

    const auditRows = await prisma.auditLog.findMany({
      where: { entityType: 'TimeLog', entityId: clockOutRes.body.id, action: 'timelog.weekly_cap_alert' },
    });
    expect(auditRows).toHaveLength(0);
  });
});
