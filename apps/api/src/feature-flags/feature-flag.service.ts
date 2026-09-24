import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { FeatureFlagCacheService } from '@shift-tracker/cache';
import { PLAN_CONTEXT_RESOLVER, PlanContextResolver } from './plan-context.resolver';

/**
 * TDD §7.2 (corrected resolution order): override wins outright; otherwise, IF there's an
 * active plan, its `featureKeys` decide — even an empty list, since that's a real
 * restriction, not an absence of one; only fall back to the catalog default when there's no
 * active plan context at all (`hasActivePlan: false`).
 */
@Injectable()
export class FeatureFlagService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: FeatureFlagCacheService,
    @Inject(PLAN_CONTEXT_RESOLVER) private readonly planContext: PlanContextResolver,
  ) {}

  async isEnabled(companyId: string, key: string): Promise<boolean> {
    const cached = await this.cache.getFeatureFlagCache(companyId, key);
    if (cached !== null) return cached;

    const [feature, override, plan] = await Promise.all([
      this.prisma.feature.findUniqueOrThrow({ where: { key } }),
      this.prisma.companyFeatureFlag.findUnique({
        where: { companyId_featureKey: { companyId, featureKey: key } },
      }),
      this.planContext.getActivePlanContext(companyId),
    ]);

    const enabled =
      override?.enabled ?? (plan.hasActivePlan ? plan.featureKeys.includes(key) : feature.defaultEnabled);

    await this.cache.setFeatureFlagCache(companyId, key, enabled);
    return enabled;
  }

  async getEffectiveFlags(companyId: string) {
    const features = await this.prisma.feature.findMany();
    const overrides = await this.prisma.companyFeatureFlag.findMany({ where: { companyId } });
    const overrideMap = new Map(overrides.map((o) => [o.featureKey, o.enabled]));
    const plan = await this.planContext.getActivePlanContext(companyId);

    return features.map((feature) => {
      const override = overrideMap.has(feature.key) ? (overrideMap.get(feature.key) as boolean) : null;
      const enabled =
        override ?? (plan.hasActivePlan ? plan.featureKeys.includes(feature.key) : feature.defaultEnabled);
      return {
        key: feature.key,
        description: feature.description,
        defaultEnabled: feature.defaultEnabled,
        override,
        enabled,
      };
    });
  }

  /**
   * BILLING_FDD §14 (2026-09-24, product decision C6) — the plan-tiered AI-generation quota,
   * resolved through the exact same `PlanContextResolver` chain every other entitlement check in
   * this codebase goes through (never a second resolution mechanism). Returns `null` for
   * "unlimited" — either because the company has no active plan context at all
   * (`hasActivePlan: false`, pre-billing/`NoopPlanContextResolver`) or because the active plan's
   * `limits.aiGenerationsPerMonth` itself is unset (e.g. ENTERPRISE) — collapsing either of those
   * into a numeric sentinel would violate the same "don't collapse absence into a number"
   * discipline this module already applies to `hasActivePlan`/`featureKeys`. This is additive to
   * (never a replacement for) the flat, plan-independent `throttle:ai-generate` abuse safety net
   * (TDD §12) — a caller enforces both, not one instead of the other.
   */
  async getAiGenerationMonthlyLimit(companyId: string): Promise<number | null> {
    const plan = await this.planContext.getActivePlanContext(companyId);
    if (!plan.hasActivePlan) return null;
    return plan.limits.aiGenerationsPerMonth ?? null;
  }

  /** TDD §7.2 — the ONLY write path for CompanyFeatureFlag (FDD §5). */
  async setOverride(companyId: string, key: string, enabled: boolean, updatedByUserId: string) {
    // Validate the feature key exists in the catalog before writing an override for it.
    await this.prisma.feature.findUniqueOrThrow({ where: { key } });

    const result = await this.prisma.companyFeatureFlag.upsert({
      where: { companyId_featureKey: { companyId, featureKey: key } },
      create: { companyId, featureKey: key, enabled, updatedByUserId },
      update: { enabled, updatedByUserId },
    });

    // Invalidate synchronously with the write — a same-request read must never see a stale value.
    await this.cache.deleteFeatureFlagCache(companyId, key);
    return result;
  }
}
