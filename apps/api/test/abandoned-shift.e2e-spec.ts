import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';
import { AbandonedShiftHandler } from '../src/timelogs/abandoned-shift.handler';

/**
 * TDD §8.4 — abandoned-shift alert scan + 16h safety-net auto-close.
 * `AbandonedShiftHandler.runAlertScan`/`runAutoClose` are exposed as public methods
 * specifically so tests can invoke them directly and deterministically instead of waiting on
 * real BullMQ repeat intervals — see the handler's own class-level comment.
 */
describe('abandoned-shift (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let handler: AbandonedShiftHandler;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    handler = app.get(AbandonedShiftHandler);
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

  async function createStaff(accessToken: string, restaurantId: string, name = 'Staffer', pin = '1234') {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, pin })
      .expect(201);
    return res.body.id as string;
  }

  async function setup() {
    const owner = await signup('owner@example.com', 'Company A');
    const restaurantId = await createRestaurant(owner.accessToken);
    const staffId = await createStaff(owner.accessToken, restaurantId, 'Staffer', '1234');
    return { owner, restaurantId, staffId };
  }

  /**
   * Seeds an open TimeLog directly (no matching Shift row), backdated past
   * `ABANDONED_ALERT_NO_SHIFT_MINUTES` (12h) so `runAlertScan`'s no-shift branch fires.
   */
  async function seedOpenTimeLogHoursAgo(companyId: string, restaurantId: string, staffId: string, hoursAgo: number) {
    return tenantContextStorage.run({ companyId }, async () =>
      prisma.timeLog.create({
        data: {
          companyId,
          restaurantId,
          staffId,
          clockInAt: new Date(Date.now() - hoursAgo * 60 * 60_000),
        },
      }),
    );
  }

  describe('runAlertScan — once-only alert guard (TDD §8.4)', () => {
    it('fires exactly one timelog.abandoned_alert and sets abandonedAlertSentAt; a second scan does not re-fire or change it', async () => {
      const { owner, restaurantId, staffId } = await setup();
      // 12h + 1 minute — past ABANDONED_ALERT_NO_SHIFT_MINUTES (12*60 = 720 min) with no matching Shift.
      const timeLog = await seedOpenTimeLogHoursAgo(owner.companyId, restaurantId, staffId, 12 + 1 / 60);

      await handler.runAlertScan();

      const afterFirst = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.findUniqueOrThrow({ where: { id: timeLog.id } }),
      );
      expect(afterFirst.abandonedAlertSentAt).not.toBeNull();

      const auditRowsAfterFirst = await prisma.auditLog.findMany({
        where: { entityType: 'TimeLog', entityId: timeLog.id, action: 'timelog.abandoned_alert' },
      });
      expect(auditRowsAfterFirst).toHaveLength(1);

      // Run again — the guard (`abandonedAlertSentAt IS NULL` in the scan's own WHERE clause)
      // must prevent a duplicate alert/audit row and must not touch the already-set timestamp.
      await handler.runAlertScan();

      const afterSecond = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.findUniqueOrThrow({ where: { id: timeLog.id } }),
      );
      expect(afterSecond.abandonedAlertSentAt?.getTime()).toBe(afterFirst.abandonedAlertSentAt?.getTime());

      const auditRowsAfterSecond = await prisma.auditLog.findMany({
        where: { entityType: 'TimeLog', entityId: timeLog.id, action: 'timelog.abandoned_alert' },
      });
      expect(auditRowsAfterSecond).toHaveLength(1);
    });

    it('does not alert on an open TimeLog still within the no-shift threshold', async () => {
      const { owner, restaurantId, staffId } = await setup();
      // 11h — under the 12h no-shift threshold.
      const timeLog = await seedOpenTimeLogHoursAgo(owner.companyId, restaurantId, staffId, 11);

      await handler.runAlertScan();

      const after = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.findUniqueOrThrow({ where: { id: timeLog.id } }),
      );
      expect(after.abandonedAlertSentAt).toBeNull();
    });
  });

  describe('runAutoClose — 16h hard-cap safety net (TDD §8.4, AUTO_CLOSE_HARD_CAP_MINUTES = 16h)', () => {
    it('sets clockOutAt, paidMinutes, and autoClosedAt correctly, and the correction/history endpoint reflects it', async () => {
      const { owner, restaurantId, staffId } = await setup();
      // 17h ago — past the 16h hard cap.
      const clockInAt = new Date(Date.now() - 17 * 60 * 60_000);
      const timeLog = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.create({
          data: { companyId: owner.companyId, restaurantId, staffId, clockInAt },
        }),
      );

      await handler.runAutoClose();

      const after = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.findUniqueOrThrow({ where: { id: timeLog.id } }),
      );

      expect(after.clockOutAt).not.toBeNull();
      expect(after.clockOutAt?.getTime()).toBe(clockInAt.getTime() + 16 * 60 * 60_000);
      expect(after.paidMinutes).toBe(16 * 60);
      expect(after.autoClosedAt).not.toBeNull();

      // TDD §8.4/§8.3 — there is no dedicated GET /timelogs/:id/history route independent of
      // the correction flow's audit trail; `runAutoClose` writes a `timelog.auto_closed`
      // AuditLog row directly via AuditLogService (not through AuditLogInterceptor, since this
      // job has no HTTP request/req.user). Assert against that AuditLog row directly, and via
      // the real `GET /timelogs/:id/history` endpoint (TimeLogsController exposes it for any
      // TimeLog id, not just ones touched by PATCH /correct).
      const historyRes = await request(app.getHttpServer())
        .get(`/timelogs/${timeLog.id}/history`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      const autoCloseEntry = historyRes.body.find((e: { action: string }) => e.action === 'timelog.auto_closed');
      expect(autoCloseEntry).toBeDefined();
      expect(autoCloseEntry.metadata.after.paidMinutes).toBe(16 * 60);
      expect(autoCloseEntry.metadata.before.clockOutAt).toBeNull();
    });

    it('does not auto-close an open TimeLog still within the 16h hard cap', async () => {
      const { owner, restaurantId, staffId } = await setup();
      const clockInAt = new Date(Date.now() - 15 * 60 * 60_000); // 15h — under the 16h cap.
      const timeLog = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.create({
          data: { companyId: owner.companyId, restaurantId, staffId, clockInAt },
        }),
      );

      await handler.runAutoClose();

      const after = await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.findUniqueOrThrow({ where: { id: timeLog.id } }),
      );
      expect(after.clockOutAt).toBeNull();
      expect(after.autoClosedAt).toBeNull();
    });
  });
});
