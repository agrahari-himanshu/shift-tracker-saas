import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §18.2/§18.3 — payroll report (JSON + CSV, same underlying query), dashboard summary
 * counters, MANAGER restaurant scoping (404 not 403/empty), and the 1-year date-range cap.
 */
describe('payroll-report (e2e)', () => {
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

  async function createStaff(accessToken: string, restaurantId: string, name: string, pin: string) {
    const res = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/staff`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, pin })
      .expect(201);
    return res.body.id as string;
  }

  /** Mirrors restaurant-manager-assignment.e2e-spec.ts's real-invite-endpoint pattern. */
  async function sendManagerInvite(accessToken: string, companyId: string, invitedEmail: string, restaurantId: string) {
    await request(app.getHttpServer())
      .post(`/companies/${companyId}/invites`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ invitedEmail, role: 'MANAGER', restaurantId })
      .expect(201);

    const rawToken = `raw-${invitedEmail}-${restaurantId}-${Math.random()}`;
    await tenantContextStorage.run({ companyId }, async () => {
      await prisma.invite.updateMany({
        where: { companyId, invitedEmail, restaurantId, consumedAt: null },
        data: { tokenHash: createHash('sha256').update(rawToken).digest('hex') },
      });
    });
    return rawToken;
  }

  async function acceptInvite(token: string) {
    const res = await request(app.getHttpServer()).post(`/invites/${token}/accept`).send({ password: 'password-123456' }).expect(200);
    return res.body.accessToken as string;
  }

  /** Seeds a closed TimeLog directly with a known paidMinutes/breakMinutes, at a given clockInAt. */
  async function seedClosedTimeLog(
    companyId: string,
    restaurantId: string,
    staffId: string,
    clockInAt: Date,
    paidMinutes: number,
    breakMinutes = 0,
  ) {
    return tenantContextStorage.run({ companyId }, async () =>
      prisma.timeLog.create({
        data: {
          companyId,
          restaurantId,
          staffId,
          clockInAt,
          clockOutAt: new Date(clockInAt.getTime() + (paidMinutes + breakMinutes) * 60_000),
          paidMinutes,
          breakMinutes,
        },
      }),
    );
  }

  describe('GET /restaurants/:id/reports/payroll (JSON) + /export.csv — one query, two renderers', () => {
    it('JSON totals equal independently-computed expected totals from seeded TimeLogs, and CSV rows match the JSON data byte-for-byte', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffAId = await createStaff(owner.accessToken, restaurantId, 'Alice', '1111');
      const staffBId = await createStaff(owner.accessToken, restaurantId, 'Bob', '2222');

      const rangeStart = new Date('2026-01-01T00:00:00.000Z');
      const rangeEnd = new Date('2026-01-31T23:59:59.999Z');

      // Alice: two TimeLogs inside the range.
      await seedClosedTimeLog(owner.companyId, restaurantId, staffAId, new Date('2026-01-05T09:00:00.000Z'), 480, 30);
      await seedClosedTimeLog(owner.companyId, restaurantId, staffAId, new Date('2026-01-06T09:00:00.000Z'), 300, 0);
      // Bob: one TimeLog inside the range.
      await seedClosedTimeLog(owner.companyId, restaurantId, staffBId, new Date('2026-01-10T09:00:00.000Z'), 200, 15);
      // Out-of-range TimeLog for Alice — must NOT be included in the sum.
      await seedClosedTimeLog(owner.companyId, restaurantId, staffAId, new Date('2026-02-05T09:00:00.000Z'), 9999, 0);

      // Independently-computed expected totals (test-author-computed, not app-recomputed).
      const expected: Record<string, { totalPaidMinutes: number; totalBreakMinutes: number; timeLogCount: number }> = {
        [staffAId]: { totalPaidMinutes: 480 + 300, totalBreakMinutes: 30 + 0, timeLogCount: 2 },
        [staffBId]: { totalPaidMinutes: 200, totalBreakMinutes: 15, timeLogCount: 1 },
      };

      const jsonRes = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: rangeStart.toISOString(), endDate: rangeEnd.toISOString() })
        .expect(200);

      expect(jsonRes.body.rows).toHaveLength(2);
      for (const row of jsonRes.body.rows) {
        const exp = expected[row.staffId];
        expect(exp).toBeDefined();
        expect(row.totalPaidMinutes).toBe(exp.totalPaidMinutes);
        expect(row.totalBreakMinutes).toBe(exp.totalBreakMinutes);
        expect(row.timeLogCount).toBe(exp.timeLogCount);
      }

      const csvRes = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/reports/payroll/export.csv`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: rangeStart.toISOString(), endDate: rangeEnd.toISOString() })
        .expect(200);

      const csvLines = (csvRes.text as string).trim().split('\r\n');
      expect(csvLines[0]).toBe('staffId,staffName,totalPaidMinutes,totalBreakMinutes,timeLogCount');

      const csvRowsByStaffId = new Map<string, string[]>();
      for (const line of csvLines.slice(1)) {
        const fields = line.split(',');
        csvRowsByStaffId.set(fields[0], fields);
      }

      // Byte-for-byte: every JSON row's fields, stringified, must match the CSV row's fields.
      for (const row of jsonRes.body.rows) {
        const csvFields = csvRowsByStaffId.get(row.staffId);
        expect(csvFields).toBeDefined();
        expect(csvFields).toEqual([
          row.staffId,
          row.staffName,
          String(row.totalPaidMinutes),
          String(row.totalBreakMinutes),
          String(row.timeLogCount),
        ]);
      }
    });

    it('includes a zero row for a Staff member with no TimeLogs in the range', async () => {
      const owner = await signup('owner2@example.com', 'Company B');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffId = await createStaff(owner.accessToken, restaurantId, 'Idle Staffer', '3333');

      const res = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-01-31T23:59:59.999Z' })
        .expect(200);

      expect(res.body.rows).toHaveLength(1);
      expect(res.body.rows[0].staffId).toBe(staffId);
      expect(res.body.rows[0].totalPaidMinutes).toBe(0);
      expect(res.body.rows[0].totalBreakMinutes).toBe(0);
      expect(res.body.rows[0].timeLogCount).toBe(0);
    });
  });

  describe('MANAGER restaurant scoping (TDD §4.3 — 404, never 403, never empty results)', () => {
    it('OWNER sees the full report for any restaurant in their company; a MANAGER assigned to only one of two restaurants gets 404 for the other', async () => {
      const owner = await signup('owner3@example.com', 'Company C');
      const restaurantA = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantB = await createRestaurant(owner.accessToken, 'Restaurant B');
      const staffAId = await createStaff(owner.accessToken, restaurantA, 'Staffer A', '1234');
      await seedClosedTimeLog(owner.companyId, restaurantA, staffAId, new Date('2026-01-05T09:00:00.000Z'), 120);

      const managerEmail = 'manager3@example.com';
      const inviteToken = await sendManagerInvite(owner.accessToken, owner.companyId, managerEmail, restaurantA);
      const managerToken = await acceptInvite(inviteToken);

      // OWNER: full access to both restaurants.
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-01-31T23:59:59.999Z' })
        .expect(200);
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantB}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-01-31T23:59:59.999Z' })
        .expect(200);

      // MANAGER: full access to their own assigned restaurant...
      const managerOwnRes = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}/reports/payroll`)
        .set('Authorization', `Bearer ${managerToken}`)
        .query({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-01-31T23:59:59.999Z' })
        .expect(200);
      expect(managerOwnRes.body.rows[0].totalPaidMinutes).toBe(120);

      // ...but 404 (not 403, not empty results) for the restaurant they aren't assigned to.
      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantB}/reports/payroll`)
        .set('Authorization', `Bearer ${managerToken}`)
        .query({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-01-31T23:59:59.999Z' })
        .expect(404);

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantB}/reports/payroll/export.csv`)
        .set('Authorization', `Bearer ${managerToken}`)
        .query({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2026-01-31T23:59:59.999Z' })
        .expect(404);
    });
  });

  describe('date-range capping (ReportingService.parseAndValidateRange, TDD §18.2 — 1 calendar year past start, rejected as 400)', () => {
    it('accepts a range exactly at the 1-year cap', async () => {
      const owner = await signup('owner4@example.com', 'Company D');
      const restaurantId = await createRestaurant(owner.accessToken);

      const start = new Date('2025-01-01T00:00:00.000Z');
      const maxEnd = new Date(start);
      maxEnd.setUTCFullYear(maxEnd.getUTCFullYear() + 1); // exactly the cap per the code's own logic

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: start.toISOString(), endDate: maxEnd.toISOString() })
        .expect(200);
    });

    it('rejects (400) a range one millisecond past the 1-year cap', async () => {
      const owner = await signup('owner5@example.com', 'Company E');
      const restaurantId = await createRestaurant(owner.accessToken);

      const start = new Date('2025-01-01T00:00:00.000Z');
      const overCap = new Date(start);
      overCap.setUTCFullYear(overCap.getUTCFullYear() + 1);
      overCap.setUTCMilliseconds(overCap.getUTCMilliseconds() + 1);

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: start.toISOString(), endDate: overCap.toISOString() })
        .expect(400);
    });

    it('rejects (400) endDate before startDate', async () => {
      const owner = await signup('owner6@example.com', 'Company F');
      const restaurantId = await createRestaurant(owner.accessToken);

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantId}/reports/payroll`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .query({ startDate: '2026-02-01T00:00:00.000Z', endDate: '2026-01-01T00:00:00.000Z' })
        .expect(400);
    });
  });

  describe('GET /companies/:id/reports/dashboard — summary counter accuracy', () => {
    it('matches independently-computed expected counts exactly', async () => {
      const owner = await signup('owner7@example.com', 'Company G');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffAId = await createStaff(owner.accessToken, restaurantId, 'Staffer A', '1111');
      const staffBId = await createStaff(owner.accessToken, restaurantId, 'Staffer B', '2222');
      // activeStaffCount expected: 2

      // One open TimeLog (openTimeLogCount: 1).
      await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.create({
          data: { companyId: owner.companyId, restaurantId, staffId: staffAId, clockInAt: new Date() },
        }),
      );

      // One auto-closed TimeLog, still needing correction (pendingCorrectionCount: 1).
      await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.timeLog.create({
          data: {
            companyId: owner.companyId,
            restaurantId,
            staffId: staffBId,
            clockInAt: new Date(Date.now() - 20 * 60 * 60_000),
            clockOutAt: new Date(Date.now() - 4 * 60 * 60_000),
            paidMinutes: 16 * 60,
            autoClosedAt: new Date(),
          },
        }),
      );

      // One normally-closed TimeLog — must NOT count as pendingCorrection or openTimeLog.
      await seedClosedTimeLog(owner.companyId, restaurantId, staffBId, new Date(Date.now() - 5 * 60 * 60_000), 120);

      // One currently-in-progress published Shift (openShiftCount: 1).
      await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.shift.create({
          data: {
            companyId: owner.companyId,
            restaurantId,
            staffId: staffAId,
            startTime: new Date(Date.now() - 60 * 60_000),
            endTime: new Date(Date.now() + 60 * 60_000),
            publishedAt: new Date(),
          },
        }),
      );
      // One future (not-yet-started) published Shift — must NOT count as openShiftCount.
      await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.shift.create({
          data: {
            companyId: owner.companyId,
            restaurantId,
            staffId: staffAId,
            startTime: new Date(Date.now() + 60 * 60_000),
            endTime: new Date(Date.now() + 120 * 60_000),
            publishedAt: new Date(),
          },
        }),
      );

      const res = await request(app.getHttpServer())
        .get(`/companies/${owner.companyId}/reports/dashboard`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(res.body).toMatchObject({
        companyId: owner.companyId,
        openShiftCount: 1,
        openTimeLogCount: 1,
        pendingCorrectionCount: 1,
        activeStaffCount: 2,
      });
    });

    it('404s (not 403) a dashboard request for a different company id', async () => {
      const owner = await signup('owner8@example.com', 'Company H');
      const ownerB = await signup('owner8b@example.com', 'Company I');

      await request(app.getHttpServer())
        .get(`/companies/${owner.companyId}/reports/dashboard`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });
  });
});
