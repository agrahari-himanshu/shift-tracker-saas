import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';

/**
 * TDD §15/§18's named `company-suspension` e2e suite (docs/TDD/TECHNICAL_DESIGN.md §18) —
 * proves `TenantGuard` and `DeviceAuthGuard` enforce the exact same suspension check (both now
 * delegate to the shared `CompanySuspensionService`, TDD §4.1/FDD §4.3):
 *
 *  1. Suspending a company blocks that company's OWNER session AND its kiosk devices, both
 *     with 403 — never a silent pass-through for either credential kind.
 *  2. Reinstating the company restores both immediately, in the same test run — no cache/
 *     staleness gap (TDD §12: a write must never leave a same-request read looking stale).
 *  3. A PLATFORM_ADMIN request against the same suspended company is never blocked by this
 *     check — `PlatformAdminGuard`'s routes go through `PlatformPrismaService` directly, not
 *     `TenantGuard`/`DeviceAuthGuard`.
 *
 * Real Postgres/Redis throughout (`createTestApp`/`resetTestDb`, FDD §11) — no mocked DB.
 */
describe('company-suspension (e2e) — TDD §4.1/§15/§18, FDD §4.3', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);
    // `resetTestDb` truncates the `Feature` catalog table too — reseed the one row this
    // suite's device-enrollment flow depends on (mirrors `device-trust.e2e-spec.ts`'s
    // identical need).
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

  // Same ALS gotcha `DevicesService.redeemEnrollmentCode`'s doc comment and
  // `device-trust.e2e-spec.ts`'s identical helper call out — an `async` callback body, not a
  // plain arrow synchronously returning the promise.
  async function enableDeviceAuth(companyId: string, userId: string) {
    await tenantContextStorage.run({ companyId }, async () => {
      return await prisma.companyFeatureFlag.create({
        data: { companyId, featureKey: 'DEVICE_AUTH_TOKENS', enabled: true, updatedByUserId: userId },
      });
    });
  }

  /** Bootstraps a real device credential end to end (enrollment code -> redeem -> device token). */
  async function enrollDevice(accessToken: string, restaurantId: string): Promise<string> {
    const codeRes = await request(app.getHttpServer())
      .post('/devices/enrollment-codes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ restaurantId })
      .expect(201);

    const redeemRes = await request(app.getHttpServer())
      .post('/devices/redeem')
      .send({ code: codeRes.body.code })
      .expect(201);

    return redeemRes.body.deviceToken as string;
  }

  /** Mirrors `company-audit-log.e2e-spec.ts`'s platform-admin bootstrap pattern exactly. */
  async function loginAsPlatformAdmin(email: string): Promise<string> {
    const passwordHash = await bcrypt.hash('admin-password-1', 12);
    await prisma.user.create({ data: { email, passwordHash, isPlatformAdmin: true } });
    const res = await request(app.getHttpServer()).post('/auth/login').send({ email, password: 'admin-password-1' });
    return res.body.accessToken as string;
  }

  /** A device-guarded punch request; the guard rejects with 403 BEFORE staffId/PIN are ever looked at. */
  function attemptPunch(deviceToken: string) {
    return request(app.getHttpServer())
      .post('/staff/nonexistent-staff-id/clock-in')
      .set('Authorization', `Bearer ${deviceToken}`)
      .send({ pin: '0000' });
  }

  it("suspending a company rejects that company's OWNER session AND its kiosk devices with 403, and reinstating restores both immediately", async () => {
    const owner = await signupOwner('owner-suspend@example.com', 'Suspend Co');
    const restaurantId = await createRestaurant(owner.accessToken);
    await enableDeviceAuth(owner.companyId, owner.userId);
    const deviceToken = await enrollDevice(owner.accessToken, restaurantId);

    // Sanity check: both credential kinds work BEFORE suspension.
    await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    // 404 (unknown staffId), never 403 — proves the device token itself is valid pre-suspension.
    await attemptPunch(deviceToken).expect(404);

    const adminToken = await loginAsPlatformAdmin('plat-admin-suspend@example.com');
    await request(app.getHttpServer())
      .post(`/platform/companies/${owner.companyId}/suspend`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    // OWNER session: TenantGuard now rejects with 403 via CompanySuspensionService.
    const ownerRes = await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerRes.status).toBe(403);
    expect(ownerRes.body.errorCode).toBe('COMPANY_SUSPENDED');

    // Kiosk device: DeviceAuthGuard now rejects with 403 via the identical shared service —
    // this is the exact gap this task closes (a suspended company's devices could otherwise
    // keep punching in/out).
    const deviceRes = await attemptPunch(deviceToken);
    expect(deviceRes.status).toBe(403);
    expect(deviceRes.body.errorCode).toBe('COMPANY_SUSPENDED');

    // Reinstating restores both immediately, in this same test run — no caching/staleness gap.
    await request(app.getHttpServer())
      .post(`/platform/companies/${owner.companyId}/reinstate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .get(`/companies/${owner.companyId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    // Back to 404 (unknown staffId) — proves the guard let the request through again, past the
    // suspension check, rather than still 403ing.
    await attemptPunch(deviceToken).expect(404);
  });

  it('never blocks a PLATFORM_ADMIN request against a suspended company', async () => {
    const owner = await signupOwner('owner-admin-view@example.com', 'Admin View Co');
    const adminToken = await loginAsPlatformAdmin('plat-admin-view@example.com');

    await request(app.getHttpServer())
      .post(`/platform/companies/${owner.companyId}/suspend`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/platform/companies/${owner.companyId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.status).toBe('SUSPENDED');
  });
});
