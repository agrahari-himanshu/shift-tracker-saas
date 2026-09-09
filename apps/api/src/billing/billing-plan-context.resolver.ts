import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import type { PlanContext, PlanContextResolver } from '../feature-flags/plan-context.resolver';

const LIVE_SUBSCRIPTION_STATUSES = ['TRIALING', 'ACTIVE', 'PAST_DUE'] as const;

/**
 * BILLING_FDD §8 — the real `PlanContextResolver` implementation, satisfying `feature-flags`'s
 * interface (one-directional dependency: `billing` imports `feature-flags`'s interface,
 * `feature-flags` never imports `billing` — TDD §7.1). Not wired into `AppModule`/
 * `FeatureFlagsModule` under `PLAN_CONTEXT_RESOLVER` yet: see the Phase B0 report for why that
 * wiring is deliberately deferred rather than swapped in now.
 *
 * `hasActivePlan` is `false` only when the company has no `Subscription` row in a live status
 * at all — an active plan with `featureKeys: []` (e.g. the seeded FREE plan) must still report
 * `hasActivePlan: true`, since that's a real restriction, not an absence of one (matching the
 * `NoopPlanContextResolver`/`FeatureFlagService` invariant this seam was built to preserve).
 */
@Injectable()
export class BillingPlanContextResolver implements PlanContextResolver {
  constructor(private readonly prisma: PrismaService) {}

  async getActivePlanContext(companyId: string): Promise<PlanContext> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { companyId, status: { in: [...LIVE_SUBSCRIPTION_STATUSES] } },
      include: { plan: true },
    });

    if (!subscription) {
      return { hasActivePlan: false, featureKeys: [], limits: {} };
    }

    return {
      hasActivePlan: true,
      featureKeys: subscription.plan.featureKeys,
      limits: {
        maxRestaurants: subscription.plan.maxRestaurants ?? undefined,
        maxStaffPerRestaurant: subscription.plan.maxStaffPerRestaurant ?? undefined,
      },
    };
  }
}
