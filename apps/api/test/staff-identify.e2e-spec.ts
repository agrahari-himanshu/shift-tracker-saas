import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §5/§9 — `POST /staff/identify`: device-token-gated PIN-to-staff resolution for the kiosk
 * clock-in flow. See `apps/api/src/staff/staff-identify.controller.ts`'s doc comment for why
 * this is a separate controller from `StaffController`.
 */
describe('staff identify (e2e)', () => {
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

  // See `timelogs.e2e-spec.ts`'s identical helper for why this must be `async () => { ...; return await ...; }`.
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
    const deviceToken = await enrollDevice(owner.accessToken, restaurantId);
    return { owner, restaurantId, deviceToken };
  }

  describe('POST /staff/identify', () => {
    it('resolves the single staff member matching the entered PIN, scoped to the device restaurant', async () => {
      const { owner, restaurantId, deviceToken } = await setup();
      const staffId = await createStaff(owner.accessToken, restaurantId, 'Alice', '1234');
      await createStaff(owner.accessToken, restaurantId, 'Bob', '5678');

      const res = await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      expect(res.body).toEqual([{ id: staffId, name: 'Alice' }]);
    });

    it('returns an empty array for a PIN that matches no staff member in this restaurant (never 401/404)', async () => {
      const { deviceToken, owner, restaurantId } = await setup();
      await createStaff(owner.accessToken, restaurantId, 'Alice', '1234');

      const res = await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '0000' })
        .expect(201);

      expect(res.body).toEqual([]);
    });

    it('returns an empty array identical in shape/status to the no-match case when the restaurant has zero staff at all (no enumeration signal)', async () => {
      const { deviceToken } = await setup();

      const res = await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      expect(res.body).toEqual([]);
    });

    it('never resolves a PIN belonging to staff in a different restaurant, even under the same company', async () => {
      const { owner, restaurantId, deviceToken } = await setup();
      await createStaff(owner.accessToken, restaurantId, 'Alice', '1234');
      const restaurant2 = await createRestaurant(owner.accessToken, 'Other Location');
      await createStaff(owner.accessToken, restaurant2, 'Other Staffer', '5678');

      const res = await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '5678' })
        .expect(201);

      expect(res.body).toEqual([]);
    });

    it('excludes soft-deleted staff from PIN resolution', async () => {
      const { owner, restaurantId, deviceToken } = await setup();
      const staffId = await createStaff(owner.accessToken, restaurantId, 'Alice', '1234');
      await request(app.getHttpServer())
        .delete(`/restaurants/${restaurantId}/staff/${staffId}`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(204);

      const res = await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234' })
        .expect(201);

      expect(res.body).toEqual([]);
    });

    it('rejects a request with no device token (401)', async () => {
      await request(app.getHttpServer()).post('/staff/identify').send({ pin: '1234' }).expect(401);
    });

    it('rejects a whitelisted-DTO violation — a client cannot smuggle restaurantId in the body', async () => {
      const { owner, restaurantId, deviceToken } = await setup();
      await createStaff(owner.accessToken, restaurantId, 'Alice', '1234');

      await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '1234', restaurantId: 'some-other-restaurant-id' })
        .expect(400);
    });

    // Reviewer finding pattern from `device-trust.e2e-spec.ts`'s redeem-endpoint test:
    // `throttle:pin-identify:<restaurantId>` (adapted from TDD §12.3, no staffId known yet).
    it('429s after 5 identify attempts for the same restaurant within the 60s window', async () => {
      const { restaurantId, deviceToken } = await setup();
      void restaurantId;

      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer())
          .post('/staff/identify')
          .set('Authorization', `Bearer ${deviceToken}`)
          .send({ pin: '0000' })
          .expect(201);
      }

      await request(app.getHttpServer())
        .post('/staff/identify')
        .set('Authorization', `Bearer ${deviceToken}`)
        .send({ pin: '0000' })
        .expect(429);
    });
  });
});
