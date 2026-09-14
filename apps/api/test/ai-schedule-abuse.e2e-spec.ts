import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { tenantContextStorage } from '../src/common/tenant/tenant-context';
import { GEMINI_SCHEDULE_CLIENT, GeminiScheduleClient } from '../src/schedules-ai/gemini-schedule-client';
import { AbandonedShiftHandler } from '../src/timelogs/abandoned-shift.handler';

/**
 * TDD §11/§12/§15 (`ai-schedule-abuse.e2e-spec.ts`, resolves review finding #7) —
 * `schedules-ai`'s cost/abuse controls: the flat `throttle:ai-generate:<companyId>` safety net,
 * and the daily unpublished-draft cleanup job.
 *
 * `GEMINI_SCHEDULE_CLIENT` is overridden with a deterministic test double for the whole suite —
 * this repo has no live Gemini API key in CI, and `ai-schedule-abuse` is specifically about the
 * abuse-control plumbing around the Gemini call, not about the real model's output.
 */
describe('ai-schedule-abuse (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const stubGeminiClient: GeminiScheduleClient = {
    generateSchedule: jest.fn(async () => []),
  };

  beforeAll(async () => {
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

  async function enableAiScheduling(companyId: string, userId: string) {
    await tenantContextStorage.run({ companyId }, async () => {
      return await prisma.companyFeatureFlag.create({
        data: { companyId, featureKey: 'AI_SCHEDULING', enabled: true, updatedByUserId: userId },
      });
    });
  }

  describe('throttle:ai-generate:<companyId> (TDD §12, review finding #7)', () => {
    it('rejects a request once the flat 10/24h safety-net limit is exceeded, independent of any plan tier', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      await enableAiScheduling(owner.companyId, owner.userId);

      for (let i = 0; i < 10; i++) {
        await request(app.getHttpServer())
          .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ weekStartDate: '2026-09-14', staffIds: [] })
          .expect(201);
      }

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ weekStartDate: '2026-09-14', staffIds: [] })
        .expect(429);
    });

    it('403s (never silently no-ops) when AI_SCHEDULING is not enabled for the company', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);

      await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/schedules/ai-generate`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ weekStartDate: '2026-09-14', staffIds: [] })
        .expect(403);
    });
  });

  describe('daily draft-batch cleanup job (TDD §11)', () => {
    async function seedShift(companyId: string, restaurantId: string, staffId: string, overrides: Record<string, unknown>) {
      return tenantContextStorage.run({ companyId }, async () => {
        return prisma.shift.create({
          data: {
            restaurantId,
            companyId,
            staffId,
            startTime: new Date('2026-09-14T09:00:00Z'),
            endTime: new Date('2026-09-14T17:00:00Z'),
            source: 'AI_GENERATED',
            draftBatchId: 'batch-1',
            publishedAt: null,
            ...overrides,
          },
        });
      });
    }

    it('soft-deletes an unpublished draft batch older than 7 days and leaves a published one untouched', async () => {
      const owner = await signup('owner@example.com', 'Company A');
      const restaurantId = await createRestaurant(owner.accessToken);
      const staffRes = await request(app.getHttpServer())
        .post(`/restaurants/${restaurantId}/staff`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ name: 'Staffer', pin: '1234' })
        .expect(201);
      const staffId = staffRes.body.id as string;

      const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      const staleShift = await seedShift(owner.companyId, restaurantId, staffId, {
        createdAt: eightDaysAgo,
        draftBatchId: 'stale-batch',
      });
      // Backdate createdAt directly — Prisma's `@default(now())` ignores a `create()`-time value
      // unless we go around it with a raw update, since `createdAt` has no `@updatedAt`-style
      // client-settable escape hatch.
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.$executeRawUnsafe(`UPDATE "Shift" SET "createdAt" = $1 WHERE id = $2`, eightDaysAgo, staleShift.id);
      });

      const freshUnpublished = await seedShift(owner.companyId, restaurantId, staffId, { draftBatchId: 'fresh-batch' });
      const publishedOld = await seedShift(owner.companyId, restaurantId, staffId, {
        draftBatchId: 'published-batch',
        publishedAt: new Date(),
      });
      await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        await prisma.$executeRawUnsafe(`UPDATE "Shift" SET "createdAt" = $1 WHERE id = $2`, eightDaysAgo, publishedOld.id);
      });

      // TDD §12's 2026-09-08 revision note: draft-batch cleanup runs on the shared `timelogs`
      // housekeeping Worker (`AbandonedShiftProcessor`, from `@shift-tracker/queue`), not a
      // dedicated `schedules-ai` Worker — the actual cleanup logic is delegated to
      // `AbandonedShiftHandler`, which this test invokes directly (same "call the handler
      // method directly, deterministically" pattern used elsewhere in this suite).
      const handler = app.get(AbandonedShiftHandler);
      await handler.runAiDraftCleanup();

      const [stale, fresh, published] = await tenantContextStorage.run({ companyId: owner.companyId }, async () => {
        return Promise.all([
          prisma.shift.findUniqueOrThrow({ where: { id: staleShift.id } }),
          prisma.shift.findUniqueOrThrow({ where: { id: freshUnpublished.id } }),
          prisma.shift.findUniqueOrThrow({ where: { id: publishedOld.id } }),
        ]);
      });

      expect(stale.isDeleted).toBe(true);
      expect(fresh.isDeleted).toBe(false);
      // Published, even though old, is never touched by the cleanup job — only unpublished
      // AI_GENERATED drafts are in scope (TDD §11).
      expect(published.isDeleted).toBe(false);

      const auditRows = await prisma.auditLog.findMany({ where: { action: 'shift.ai_draft_batch_expired' } });
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].entityId).toBe('stale-batch');
    });
  });
});
