import { Injectable } from '@nestjs/common';
import { PlanKey } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import type { PlanContext, PlanContextResolver } from '../feature-flags/plan-context.resolver';

const LIVE_SUBSCRIPTION_STATUSES = ['TRIALING', 'ACTIVE', 'PAST_DUE'] as const;

/**
 * BILLING_FDD §8 — the real `PlanContextResolver` implementation, satisfying `feature-flags`'s
 * interface (one-directional dependency: `billing` imports `feature-flags`'s interface,
 * `feature-flags` never imports `billing` — TDD §7.1). Wired into `AppModule`/
 * `FeatureFlagsModule` under `PLAN_CONTEXT_RESOLVER` (see FeatureFlagsModule's provider comment).
 *
 * `hasActivePlan` is `false` only when there is genuinely no plan to resolve against at all —
 * in practice that never happens here, since every company always has at least a FREE
 * `Subscription`/plan (BILLING_FDD §3/§7). A lapsed/canceled company (no `Subscription` row in
 * a live status) still has a real plan — it falls through to the always-real, non-deletable
 * FREE catalog row (§8: "With no active paid Subscription, there is no active Plan beyond FREE,
 * so resolution falls through to FREE.featureKeys") — `hasActivePlan: true` with FREE's
 * `featureKeys`/limits, never collapsed into a "no plan" state. `hasActivePlan: false` and an
 * active plan with `featureKeys: []` are different states and must never be conflated with an
 * array-length check (TDD §7.1).
 */
@Injectable()
export class BillingPlanContextResolver implements PlanContextResolver {
  constructor(private readonly prisma: PrismaService) {}

  async getActivePlanContext(companyId: string): Promise<PlanContext> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { companyId, status: { in: [...LIVE_SUBSCRIPTION_STATUSES] } },
      include: { plan: true },
    });

    const plan =
      subscription?.plan ??
      (await this.prisma.plan.findUniqueOrThrow({ where: { key: PlanKey.FREE } }));

    return {
      hasActivePlan: true,
      featureKeys: plan.featureKeys,
      limits: {
        maxRestaurants: plan.maxRestaurants ?? undefined,
        maxStaffPerRestaurant: plan.maxStaffPerRestaurant ?? undefined,
        aiGenerationsPerMonth: plan.aiGenerationsPerMonth ?? undefined,
      },
    };
  }
}
