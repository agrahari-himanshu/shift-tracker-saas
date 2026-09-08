import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * `GET /staff/:id/current-status` — TDD §5's API surface table + §9's revision note
 * (product-owner decision, 2026-09-08). Exists so the kiosk can resync verified punch state
 * after a `clock-in` 409 (`ALREADY_CLOCKED_IN`) race, instead of guessing client-side.
 *
 * Setup mirrors `timelogs.e2e-spec.ts` exactly (same device-trust enrollment flow).
 */
describe('staff current-status (e2e)', () => {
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

  describe('GET /staff/:id/current-status', () => {
    it('returns CLOCKED_OUT with a null timeLog when there is no open TimeLog', async () => {
      const { staffId, deviceToken } = await setup();

      const res = await request(app.getHttpServer())
        .get(`/staff/${staffId}/current-status`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(200);

      expect(res.body).toEqual({ staffId, status: 'CLOCKED_OUT', timeLog: null });
    });

    it('returns CLOCKED_IN with the open TimeLog after a clock-in', async () => {
      const { staffId, deviceToken } = await setup();

      const clockInRes = await request(app.getHttpServer())
        .post(`/staff/${staffId}/clock-in`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/staff/${staffId}/current-status`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(200);

      expect(res.body.staffId).toBe(staffId);
      expect(res.body.status).toBe('CLOCKED_IN');
      expect(res.body.timeLog.id).toBe(clockInRes.body.id);
      expect(res.body.timeLog.clockOutAt).toBeNull();
    });

    it('returns ON_BREAK once a break has been started without ending it', async () => {
      const { staffId, deviceToken } = await setup();

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await request(app.getHttpServer()).post(`/staff/${staffId}/break-start`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      const res = await request(app.getHttpServer())
        .get(`/staff/${staffId}/current-status`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(200);

      expect(res.body.status).toBe('ON_BREAK');
      expect(res.body.timeLog.breakStartAt).not.toBeNull();
      expect(res.body.timeLog.breakEndAt).toBeNull();
    });

    it('returns to CLOCKED_IN (not ON_BREAK) after a break has ended', async () => {
      const { staffId, deviceToken } = await setup();

      await request(app.getHttpServer()).post(`/staff/${staffId}/clock-in`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await request(app.getHttpServer()).post(`/staff/${staffId}/break-start`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);
      await request(app.getHttpServer()).post(`/staff/${staffId}/break-end`).set('Authorization', `Bearer ${deviceToken}`).send({ pin: '1234' }).expect(201);

      const res = await request(app.getHttpServer())
        .get(`/staff/${staffId}/current-status`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(200);

      expect(res.body.status).toBe('CLOCKED_IN');
      expect(res.body.timeLog.breakEndAt).not.toBeNull();
    });

    it('404s (not 403) for a staff id belonging to a different restaurant on this device', async () => {
      const { deviceToken, owner } = await setup();
      const restaurant2 = await createRestaurant(owner.accessToken, 'Other Location');
      const staffFromOtherRestaurant = await createStaff(owner.accessToken, restaurant2, 'Other Staffer', '5678');

      await request(app.getHttpServer())
        .get(`/staff/${staffFromOtherRestaurant}/current-status`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(404);
    });

    it('404s for a staff id belonging to a different company entirely', async () => {
      const { deviceToken } = await setup();
      const ownerB = await signup('owner-b@example.com', 'Company B');
      const restaurantB = await createRestaurant(ownerB.accessToken);
      const staffB = await createStaff(ownerB.accessToken, restaurantB, 'Other Co Staffer', '4321');

      await request(app.getHttpServer())
        .get(`/staff/${staffB}/current-status`)
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(404);
    });

    it('401s with no device token', async () => {
      const { staffId } = await setup();

      await request(app.getHttpServer()).get(`/staff/${staffId}/current-status`).expect(401);
    });
  });
});
