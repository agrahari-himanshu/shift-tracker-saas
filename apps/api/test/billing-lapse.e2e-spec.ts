import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createTestApp, resetTestDb } from './utils/test-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { runWithTenantContext } from '../src/common/tenant/tenant-context';

/**
 * BILLING_FDD §8 — lapse-simulation test, run against the REAL, unmocked `AppModule` DI graph
 * (no `PLAN_CONTEXT_RESOLVER` override — overriding it would hide the exact bug this test
 * exists to surface).
 *
 * ============================================================================================
 * KNOWN, CONFIRMED BUGS — this suite is EXPECTED TO FAIL until backend-engineer fixes them.
 * Do not delete, skip, or "fix" this test by weakening its assertions to match current (wrong)
 * behavior — that would silently encode the bug as intended behavior.
 * ============================================================================================
 *
 * Bug 1 — billing has NO effect on feature-flag resolution at all, right now, in the real app:
 *   `apps/api/src/feature-flags/feature-flags.module.ts:18` still binds
 *   `PLAN_CONTEXT_RESOLVER` to `NoopPlanContextResolver`, not `BillingPlanContextResolver`
 *   (`apps/api/src/billing/billing-plan-context.resolver.ts`). `NoopPlanContextResolver` always
 *   returns `{ hasActivePlan: false, featureKeys: [], limits: {} }` regardless of the company's
 *   real `Subscription` row — so `FeatureFlagService.resolve`'s (`getEffectiveFlags`/`isEnabled`,
 *   `apps/api/src/feature-flags/feature-flag.service.ts:20-49`) plan branch never runs; every
 *   company, on every plan, in every subscription status, always falls through to the catalog
 *   `Feature.defaultEnabled`. This means an ACTIVE PRO subscription whose plan genuinely grants a
 *   feature via `featureKeys` is currently indistinguishable from having no subscription at all.
 *
 * Bug 2 — even once Bug 1 is fixed, the "no active plan" fallback is itself wrong per BILLING_FDD
 *   §8: `apps/api/src/billing/billing-plan-context.resolver.ts:29-31`'s
 *   `getActivePlanContext` returns `hasActivePlan: false` when there is no LIVE (TRIALING/
 *   ACTIVE/PAST_DUE) `Subscription` row — but §8 says a lapsed/canceled company should resolve
 *   as if on the FREE plan (`hasActivePlan: true`, `featureKeys: FREE.featureKeys`), since
 *   "with no active paid Subscription, there is no active plan beyond FREE," not "no plan at
 *   all." This test cannot independently exercise Bug 2 on its own today — Bug 1 means
 *   `BillingPlanContextResolver` is never even consulted by the real app, so Bug 2's wrong
 *   return value is currently unreachable/masked. Once Bug 1 is fixed, re-run this suite: the
 *   post-cancellation assertion below would still incorrectly resolve against the catalog
 *   default (via Bug 2) rather than FREE's real `featureKeys`, unless Bug 2 is fixed too.
 *
 * What DOES already work correctly (asserted below, and expected to keep passing): canceling a
 * subscription mutates nothing on `Restaurant`/`Staff`/`Shift`/`TimeLog` — `BillingEventHandler`
 * (see its class doc comment) only ever writes `Subscription`/`AuditLog` rows.
 */
describe('billing-lapse (e2e) — BILLING_FDD §8, real unmocked AppModule DI graph', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const GATED_FEATURE_KEY = 'PAYROLL_ADJUSTMENTS';

  beforeAll(async () => {
    app = await createTestApp(); // no overrideProvider(PLAN_CONTEXT_RESOLVER, ...) — real wiring
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDb(app);

    await prisma.plan.upsert({
      where: { key: 'FREE' },
      create: {
        key: 'FREE', name: 'Free', priceAmount: '0.00', currency: 'USD',
        billingInterval: 'MONTHLY', trialDays: 0, maxRestaurants: 1, maxStaffPerRestaurant: 10, featureKeys: [],
      },
      update: { featureKeys: [] },
    });
    await prisma.plan.upsert({
      where: { key: 'PRO' },
      create: {
        key: 'PRO', name: 'Pro', priceAmount: '49.00', currency: 'USD',
        billingInterval: 'MONTHLY', trialDays: 14, maxRestaurants: 10, maxStaffPerRestaurant: 100,
        featureKeys: [GATED_FEATURE_KEY],
      },
      update: { featureKeys: [GATED_FEATURE_KEY] },
    });

    // `resetTestDb` reseeds the Feature catalog with `defaultEnabled: false` for every key
    // (see `reset-db.ts`) — that's exactly the value this test needs: a company with NO
    // matching plan/override should see this feature disabled, so an incorrect "enabled" only
    // happens if the (buggy) fallback path itself defaults it on.
    await prisma.feature.upsert({
      where: { key: GATED_FEATURE_KEY },
      create: { key: GATED_FEATURE_KEY, description: 'test', defaultEnabled: false },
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
    return { accessToken: res.body.accessToken as string, companyId: decoded.companyId as string };
  }

  async function loginAsPlatformAdmin(email: string): Promise<string> {
    const passwordHash = await bcrypt.hash('admin-password-1', 12);
    await prisma.user.create({ data: { email, passwordHash, isPlatformAdmin: true } });
    const res = await request(app.getHttpServer()).post('/auth/login').send({ email, password: 'admin-password-1' });
    return res.body.accessToken as string;
  }

  async function waitForSignupSubscription(companyId: string) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const found = await runWithTenantContext({ companyId }, async () => {
        return await prisma.subscription.findFirst({ where: { companyId } });
      });
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error(`No Subscription row appeared for companyId=${companyId} after polling`);
  }

  async function getEffectiveFlags(adminToken: string, companyId: string) {
    const res = await request(app.getHttpServer())
      .get(`/platform/companies/${companyId}/feature-flags`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    return res.body as Array<{ key: string; enabled: boolean }>;
  }

  it(
    'an ACTIVE PRO subscription grants the feature; canceling it degrades resolution to FREE (BILLING_FDD §8) ' +
      'without mutating any Restaurant/Staff/Shift/TimeLog row — CURRENTLY FAILS, see class doc comment (Bug 1/Bug 2)',
    async () => {
      const owner = await signupOwner('lapse-owner@example.com', 'Lapse Co');
      const adminToken = await loginAsPlatformAdmin('lapse-admin@example.com');

      const freshSub = await waitForSignupSubscription(owner.companyId);
      const proPlan = await prisma.plan.findUniqueOrThrow({ where: { key: 'PRO' } });

      // Put the company on a genuinely ACTIVE, paid PRO subscription that grants the gated
      // feature via its featureKeys — the real-world state BILLING_FDD §8 says must enable it.
      await runWithTenantContext({ companyId: owner.companyId }, async () => {
        return await prisma.subscription.update({
          where: { id: freshSub.id },
          data: { planId: proPlan.id, status: 'ACTIVE', trialEndsAt: null },
        });
      });

      // Snapshot tenant data counts/values BEFORE cancellation, to prove cancellation later
      // mutates none of them (BILLING_FDD §8's "no tenant data is touched" guarantee).
      const restaurantCountBefore = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.restaurant.count({ where: { companyId: owner.companyId } }),
      );
      const staffCountBefore = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.staff.count({ where: { companyId: owner.companyId } }),
      );
      const shiftCountBefore = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.shift.count({ where: { companyId: owner.companyId } }),
      );
      const timeLogCountBefore = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.timeLog.count({ where: { companyId: owner.companyId } }),
      );

      // --- Bug 1 surfaces here ---
      // Expected (BILLING_FDD §8): the ACTIVE PRO subscription's featureKeys grant this feature,
      // so it must resolve enabled. Actual (today): `NoopPlanContextResolver` is still wired
      // (feature-flags.module.ts:18), so this resolves via the catalog default (`false`)
      // regardless of the real, ACTIVE, paid subscription.
      const flagsBeforeCancel = await getEffectiveFlags(adminToken, owner.companyId);
      const gatedBefore = flagsBeforeCancel.find((f) => f.key === GATED_FEATURE_KEY);
      expect(gatedBefore?.enabled).toBe(true); // EXPECTED TO FAIL — see Bug 1 above

      // Cancel: BILLING_FDD §8 says this must make FeatureFlagService fall back to FREE's
      // featureKeys (which do NOT include this feature) — i.e. resolve to disabled.
      await runWithTenantContext({ companyId: owner.companyId }, async () => {
        return await prisma.subscription.update({
          where: { id: freshSub.id },
          data: { status: 'CANCELED' },
        });
      });

      const flagsAfterCancel = await getEffectiveFlags(adminToken, owner.companyId);
      const gatedAfter = flagsAfterCancel.find((f) => f.key === GATED_FEATURE_KEY);
      expect(gatedAfter?.enabled).toBe(false); // happens to pass today, but for the WRONG
      // reason (Bug 1: Noop always disables it, not because cancellation degraded a real plan
      // read) — this assertion alone does NOT prove BILLING_FDD §8 lapse behavior is correct.

      // No tenant data mutated by cancellation, regardless of the feature-flag bugs above.
      const restaurantCountAfter = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.restaurant.count({ where: { companyId: owner.companyId } }),
      );
      const staffCountAfter = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.staff.count({ where: { companyId: owner.companyId } }),
      );
      const shiftCountAfter = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.shift.count({ where: { companyId: owner.companyId } }),
      );
      const timeLogCountAfter = await runWithTenantContext({ companyId: owner.companyId }, async () =>
        prisma.timeLog.count({ where: { companyId: owner.companyId } }),
      );
      expect(restaurantCountAfter).toBe(restaurantCountBefore);
      expect(staffCountAfter).toBe(staffCountBefore);
      expect(shiftCountAfter).toBe(shiftCountBefore);
      expect(timeLogCountAfter).toBe(timeLogCountBefore);
    },
  );
});
