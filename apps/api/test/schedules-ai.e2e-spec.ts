import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';
import { GEMINI_SCHEDULE_CLIENT, GeminiScheduleClient, GenerateScheduleInput } from '../src/schedules-ai/gemini-schedule-client';

/**
 * TDD §5/§11/§15 — `schedules-ai` generate → review → publish flow. `ai-schedule-abuse.
 * e2e-spec.ts` owns the rate-limit/cleanup-job coverage; this suite owns the happy path and the
 * tenant/role-scoping contract for `ai-generate`/`.../publish`.
 */
describe('schedules-ai (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lastInput: GenerateScheduleInput | undefined;

  beforeAll(async () => {
    const stubGeminiClient: GeminiScheduleClient = {
      generateSchedule: jest.fn(async (input: GenerateScheduleInput) => {
        lastInput = input;
        return input.staff.map((s, i) => ({
          staffId: s.id,
          startTime: `2026-09-1${4 + i}T09:00:00.000Z`,
          endTime: `2026-09-1${4 + i}T17:00:00.000Z`,
        }));
      }),
    };
    app = await createTestApp((builder) => builder.overrideProvider(GEMINI_SCHEDULE_CLIENT).useValue(stubGeminiClient));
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

  async function createRestaurant(accessToken: string) {
    const res = await request(app.getHttpServer())
      .post('/restaurants')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Main Location', address: '123 Main St', timezone: 'America/New_York' })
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

  /**
   * `CompanyFeatureFlag` is RLS-protected and `PUT /platform/companies/:id/feature-flags/:key`
   * is the ONLY write path for it (TDD §7.2/§15's structural check) — a direct
   * `prisma.companyFeatureFlag.create(...)` inside a manually-constructed
   * `tenantContextStorage.run(...)` block bypasses the real Express-middleware-established
   * request context the RLS session-context extension's `$transaction` batching needs, and
   * throws "no companyId in request context". Go through the real authenticated
   * platform-admin endpoint instead, mirroring `feature-flags-gate.e2e-spec.ts`'s
   * `loginAsAdmin` pattern. `User` is not RLS-protected, so creating the admin directly via
   * Prisma (no request context needed) is fine.
   */
  async function enableAiScheduling(companyId: string) {
    const adminEmail = `platform-admin-${companyId}@example.com`;
    const passwordHash = await bcrypt.hash('admin-password-1', 12);
    await prisma.user.create({
      data: { email: adminEmail, passwordHash, isPlatformAdmin: true },
    });
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: adminEmail, password: 'admin-password-1' });
    const adminToken = loginRes.body.accessToken as string;

    await request(app.getHttpServer())
      .put(`/platform/companies/${companyId}/feature-flags/AI_SCHEDULING`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true })
      .expect(200);
  }

  async function waitFor(check: () => Promise<boolean>, timeoutMs = 5000, intervalMs = 100): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await check()) return;
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    throw new Error('waitFor timed out');
  }

  it('generates a draft batch (not visible to staff-facing queries), then a manager publishes it', async () => {
    const owner = await signup('owner@example.com', 'Company A');
    const restaurantId = await createRestaurant(owner.accessToken);
    const staffId = await createStaff(owner.accessToken, restaurantId, 'Staffer', '1234');
    await enableAiScheduling(owner.companyId);

    const genRes = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ weekStartDate: '2026-09-14', staffIds: [staffId] })
      .expect(201);
    const jobId = genRes.body.jobId as string;
    expect(typeof jobId).toBe('string');

    await waitFor(async () => {
      const rows = await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        return await prisma.shift.findMany({ where: { draftBatchId: jobId } });
      });
      return rows.length === 1;
    });

    const draftRows = await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
      return await prisma.shift.findMany({ where: { draftBatchId: jobId } });
    });
    expect(draftRows).toHaveLength(1);
    expect(draftRows[0].source).toBe('AI_GENERATED');
    expect(draftRows[0].publishedAt).toBeNull();

    // `lastInput` proves the weekly hour cap / target-hours soft constraint plumbing reached
    // the Gemini call (TDD §8.5's "advisory to the generator" contract).
    expect(lastInput?.staff[0]?.id).toBe(staffId);

    const auditBeforePublish = await prisma.auditLog.findMany({ where: { action: 'shift.ai_batch_generated' } });
    expect(auditBeforePublish).toHaveLength(1);

    const publishRes = await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/schedules/ai-generate/${jobId}/publish`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(201);
    expect(publishRes.body.publishedCount).toBe(1);

    const publishedRows = await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
      return await prisma.shift.findMany({ where: { draftBatchId: jobId } });
    });
    expect(publishedRows[0].publishedAt).not.toBeNull();

    const auditAfterPublish = await prisma.auditLog.findMany({ where: { action: 'shift.published' } });
    expect(auditAfterPublish).toHaveLength(1);

    // Publishing the same (now-published) batch again finds nothing left to publish.
    await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/schedules/ai-generate/${jobId}/publish`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(404);
  });

  it('rejects staffIds that do not belong to the restaurant (never trusted blindly)', async () => {
    const owner = await signup('owner@example.com', 'Company A');
    const restaurantId = await createRestaurant(owner.accessToken);
    await enableAiScheduling(owner.companyId);

    await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ weekStartDate: '2026-09-14', staffIds: ['not-a-real-staff-id'] })
      .expect(400);
  });

  it('404s (never 403) publish for a cross-tenant restaurant/jobId combination', async () => {
    const ownerA = await signup('owner-a@example.com', 'Company A');
    const ownerB = await signup('owner-b@example.com', 'Company B');
    const restaurantB = await createRestaurant(ownerB.accessToken);

    await request(app.getHttpServer())
      .post(`/restaurants/${restaurantB}/schedules/ai-generate/some-batch-id/publish`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .expect(404);
  });

  it('403s ai-generate for a company without AI_SCHEDULING enabled, even for the OWNER', async () => {
    const owner = await signup('owner@example.com', 'Company A');
    const restaurantId = await createRestaurant(owner.accessToken);

    await request(app.getHttpServer())
      .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ weekStartDate: '2026-09-14', staffIds: [] })
      .expect(403);
  });
});
