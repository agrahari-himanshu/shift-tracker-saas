import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { REDIS_CLIENT } from '../common/redis/redis.module';
import type Redis from 'ioredis';
import { PLAN_CONTEXT_RESOLVER, PlanContextResolver } from './plan-context.resolver';

const CACHE_TTL_SECONDS = 300;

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
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(PLAN_CONTEXT_RESOLVER) private readonly planContext: PlanContextResolver,
  ) {}

  private cacheKey(companyId: string, key: string): string {
    return `flags:${companyId}:${key}`;
  }

  async isEnabled(companyId: string, key: string): Promise<boolean> {
    const cacheKey = this.cacheKey(companyId, key);
    const cached = await this.redis.get(cacheKey);
    if (cached !== null) return cached === '1';

    const [feature, override, plan] = await Promise.all([
      this.prisma.feature.findUniqueOrThrow({ where: { key } }),
      this.prisma.companyFeatureFlag.findUnique({
        where: { companyId_featureKey: { companyId, featureKey: key } },
      }),
      this.planContext.getActivePlanContext(companyId),
    ]);

    const enabled =
      override?.enabled ?? (plan.hasActivePlan ? plan.featureKeys.includes(key) : feature.defaultEnabled);

    await this.redis.set(cacheKey, enabled ? '1' : '0', 'EX', CACHE_TTL_SECONDS);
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
    await this.redis.del(this.cacheKey(companyId, key));
    return result;
  }
}
