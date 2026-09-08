import { Controller, Get, INestApplication, Module, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';
import { AppModule } from '../src/app.module';
import { DeviceAuthGuard } from '../src/devices/guards/device-auth.guard';
import { DevicesModule } from '../src/devices/devices.module';

// TDD §15's named `device-trust` e2e suite: "concurrent redemption of one code resolves
// exactly one 201 and one 409; a revoked device's token is rejected on the next punch attempt
// within the same test (no propagation delay tolerated)."
//
// Phase 3 has no real punch endpoint yet (that's a later phase) — this throwaway controller,
// guarded by the real `DeviceAuthGuard`, is the stand-in "punch-shaped" route so the guard's
// signature+DB-lookup behavior is exercised over real HTTP, exactly as a later phase's kiosk
// endpoint would use it.
@Controller('__test-only/punch')
class PunchTestController {
  @Get()
  @UseGuards(DeviceAuthGuard)
  punch(@Req() req: any) {
    return { ok: true, deviceId: req.device.id, restaurantId: req.device.restaurantId };
  }
}

@Module({ imports: [DevicesModule], controllers: [PunchTestController] })
class PunchTestModule {}

describe('device-trust (e2e) — TDD §9/§15, FDD §7.3', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule, PunchTestModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    // `resetTestDb` truncates the `Feature` catalog table too — reseed the one row this
    // suite's gate depends on (mirrors `feature-flags-gate.e2e-spec.ts`'s identical need).
    await prisma.feature.upsert({
      where: { key: 'DEVICE_AUTH_TOKENS' },
      create: { key: 'DEVICE_AUTH_TOKENS', description: 'test', defaultEnabled: false },
      update: { defaultEnabled: false },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  async function signupOwner(email: string, companyName: string) {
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

  async function createRestaurant(accessToken: string, name = 'Main Location') {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name, address: '123 Main St', timezone: 'America/New_York' })
      .expect(201);
    return res.body.id as string;
  }

  // NOTE: restaurant-scoped MANAGER access (a MANAGER assigned to Restaurant A being blocked
  // from acting on Restaurant B) is covered at the controller-unit level in
  // `devices.controller.spec.ts`/`restaurant-devices.controller.spec.ts`, not here. This
  // codebase currently has no way to construct a real, authenticated MANAGER session end to
  // end: `CompanyMembershipRole` (prisma/schema.prisma) only defines `OWNER`, and
  // `AccessTokenPayload.role` (`apps/api/src/auth/strategies/jwt.strategy.ts`) is typed
  // `'OWNER'` only — confirmed by running the existing (already-failing, out of this task's
  // scope) `restaurant-manager-assignment.e2e-spec.ts`, which fails all 10 cases trying to do
  // exactly this. That gap is a pre-existing, cross-module prerequisite (schema + auth, not
  // devices) and is called out in the final report rather than worked around here.

  // `async () => { ...; return await ...; }` — not a plain arrow synchronously returning the
  // promise — see `DevicesService.redeemEnrollmentCode`'s identical comment on this ALS gotcha.
  async function enableDeviceAuth(companyId: string, userId: string) {
    await tenantContextStorage.run({ companyId }, async () => {
      return await prisma.companyFeatureFlag.create({
        data: { companyId, featureKey: 'DEVICE_AUTH_TOKENS', enabled: true, updatedByUserId: userId },
      });
    });
  }

  describe('POST /devices/enrollment-codes', () => {
    it('is unreachable (403) for a company without DEVICE_AUTH_TOKENS enabled', async () => {
      const owner = await signupOwner('owner-off@example.com', 'Off Co');
      const restaurantId = await createRestaurant(owner.accessToken);

      await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ restaurantId })
        .expect(403);
    });

    it('generates a 10-minute single-use 6-digit code once the flag is enabled', async () => {
      const owner = await signupOwner('owner-on@example.com', 'On Co');
      const restaurantId = await createRestaurant(owner.accessToken);
      await enableDeviceAuth(owner.companyId, owner.userId);

      const res = await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ restaurantId })
        .expect(201);

      expect(res.body.code).toMatch(/^\d{6}$/);
      expect(res.body.restaurantId).toBe(restaurantId);
      expect(res.body.id).toBeDefined();
      // Never exposes anything beyond the intended fields.
      expect(res.body.consumedAt).toBeUndefined();
    });
  });

  describe('POST /devices/redeem — concurrency (TDD §9/§15)', () => {
    it('resolves exactly one 201 and one 409 for two concurrent redemptions of the same code', async () => {
      const owner = await signupOwner('owner-race@example.com', 'Race Co');
      const restaurantId = await createRestaurant(owner.accessToken);
      await enableDeviceAuth(owner.companyId, owner.userId);

      const codeRes = await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ restaurantId })
        .expect(201);
      const { code } = codeRes.body;

      const [first, second] = await Promise.all([
        request(app.getHttpServer()).post('/devices/redeem').send({ code }),
        request(app.getHttpServer()).post('/devices/redeem').send({ code }),
      ]);

      const statuses = [first.status, second.status].sort();
      expect(statuses).toEqual([201, 409]);

      const winner = first.status === 201 ? first : second;
      expect(winner.body.deviceToken).toBeDefined();
      expect(winner.body.restaurantId).toBe(restaurantId);
      // Only ever exactly one Device row was created for this code.
      const devices = await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        return await prisma.device.findMany({ where: { restaurantId } });
      });
      expect(devices).toHaveLength(1);

      // The redemption itself produced an audit row for the Device creation (TDD §13.3),
      // even though the request that created it was unauthenticated.
      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'Device', action: 'device.created' } });
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].companyId).toBe(owner.companyId);

      // Reviewer finding (MINOR): the raw enrollment code must never land unredacted in the
      // audit row's metadata.body (it's a bearer-style credential for the duration it's live).
      const metadata = auditRows[0].metadata as { body?: Record<string, unknown> };
      expect(metadata.body?.code).toBe('[redacted]');
      expect(JSON.stringify(metadata)).not.toContain(code);
    });

    it('rejects redemption of an unknown code (404)', async () => {
      await request(app.getHttpServer()).post('/devices/redeem').send({ code: '999999' }).expect(404);
    });

    // Reviewer finding (CRITICAL): TDD §8.3/§12 requires this one unauthenticated write to be
    // rate-limited — there's no account to lock out, so the only meaningful scope is IP.
    it('429s after 5 redeem attempts from the same IP within the 60s window', async () => {
      for (let i = 0; i < 5; i++) {
        const res = await request(app.getHttpServer()).post('/devices/redeem').send({ code: '000000' });
        expect(res.status).toBe(404); // wrong code, but still counts toward the bucket
      }

      await request(app.getHttpServer()).post('/devices/redeem').send({ code: '000000' }).expect(429);
    });

    it('rejects redemption of an expired code (400)', async () => {
      const owner = await signupOwner('owner-expired@example.com', 'Expired Co');
      const restaurantId = await createRestaurant(owner.accessToken);
      await enableDeviceAuth(owner.companyId, owner.userId);

      await tenantContextStorage.run({ companyId: owner.companyId }, async () =>
        prisma.deviceEnrollmentCode.create({
          data: {
            companyId: owner.companyId,
            restaurantId,
            code: '111222',
            expiresAt: new Date(Date.now() - 1000),
          },
        }),
      );

      await request(app.getHttpServer()).post('/devices/redeem').send({ code: '111222' }).expect(400);
    });

    it('rejects companyId/restaurantId in the redeem body (ValidationPipe forbidNonWhitelisted)', async () => {
      await request(app.getHttpServer())
        .post('/devices/redeem')
        .send({ code: '123456', companyId: 'sneaky', restaurantId: 'sneaky' })
        .expect(400);
    });
  });

  describe('Device revocation + DeviceAuthGuard (TDD §9/§15 — revoked token rejected immediately)', () => {
    it('rejects a revoked device token on the very next request (no propagation delay)', async () => {
      const owner = await signupOwner('owner-revoke@example.com', 'Revoke Co');
      const restaurantId = await createRestaurant(owner.accessToken);
      await enableDeviceAuth(owner.companyId, owner.userId);

      const codeRes = await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ restaurantId })
        .expect(201);

      const redeemRes = await request(app.getHttpServer())
        .post('/devices/redeem')
        .send({ code: codeRes.body.code })
        .expect(201);
      const { deviceToken, id: deviceId } = redeemRes.body;

      // Token works before revocation.
      await request(app.getHttpServer())
        .get('/__test-only/punch')
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .post(`/devices/${deviceId}/revoke`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(201);

      // Same token, same signature — rejected immediately once revoked.
      await request(app.getHttpServer())
        .get('/__test-only/punch')
        .set('Authorization', `Bearer ${deviceToken}`)
        .expect(401);

      const auditRows = await prisma.auditLog.findMany({ where: { entityType: 'Device', action: 'device.revoked' } });
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].entityId).toBe(deviceId);
    });

    it('404s (not 403) when an OWNER tries to revoke another company’s device', async () => {
      const ownerA = await signupOwner('owner-a@example.com', 'Company A');
      const restaurantIdA = await createRestaurant(ownerA.accessToken);
      await enableDeviceAuth(ownerA.companyId, ownerA.userId);

      const codeRes = await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ restaurantId: restaurantIdA })
        .expect(201);
      const redeemRes = await request(app.getHttpServer())
        .post('/devices/redeem')
        .send({ code: codeRes.body.code })
        .expect(201);

      const ownerB = await signupOwner('owner-b@example.com', 'Company B');
      await request(app.getHttpServer())
        .post(`/devices/${redeemRes.body.id}/revoke`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });

    it('rejects an invalid/garbage device token (401), never trusting signature validity alone', async () => {
      await request(app.getHttpServer())
        .get('/__test-only/punch')
        .set('Authorization', 'Bearer not-a-real-token')
        .expect(401);
    });
  });

  describe('GET /restaurants/:restaurantId/devices (TDD §9 — restaurant-scoped device list)', () => {
    async function redeemDeviceFor(ownerAccessToken: string, restaurantId: string) {
      const codeRes = await request(app.getHttpServer())
        .post('/devices/enrollment-codes')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({ restaurantId })
        .expect(201);
      const redeemRes = await request(app.getHttpServer())
        .post('/devices/redeem')
        .send({ code: codeRes.body.code })
        .expect(201);
      return redeemRes.body.id as string;
    }

    it('lists devices for a restaurant, scoped to that restaurant only', async () => {
      const owner = await signupOwner('owner-list@example.com', 'List Co');
      const restaurantA = await createRestaurant(owner.accessToken, 'Restaurant A');
      const restaurantB = await createRestaurant(owner.accessToken, 'Restaurant B');
      await enableDeviceAuth(owner.companyId, owner.userId);

      const deviceA = await redeemDeviceFor(owner.accessToken, restaurantA);
      await redeemDeviceFor(owner.accessToken, restaurantB);

      const res = await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}/devices`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(deviceA);
      expect(res.body[0].restaurantId).toBe(restaurantA);
      // DeviceResponseDto's default-deny serialization: no secretHash/currentTokenId leak.
      expect(res.body[0].secretHash).toBeUndefined();
      expect(res.body[0].currentTokenId).toBeUndefined();
    });

    it('404s (not 403) for a cross-tenant restaurant id', async () => {
      const ownerA = await signupOwner('owner-list-a@example.com', 'List Co A');
      const restaurantA = await createRestaurant(ownerA.accessToken, 'Restaurant A');

      const ownerB = await signupOwner('owner-list-b@example.com', 'List Co B');

      await request(app.getHttpServer())
        .get(`/restaurants/${restaurantA}/devices`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .expect(404);
    });
  });
});
