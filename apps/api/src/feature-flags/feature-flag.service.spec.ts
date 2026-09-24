import { FeatureFlagService } from './feature-flag.service';
import type { PlanContext, PlanContextResolver } from './plan-context.resolver';

function makeCacheStub() {
  const store = new Map<string, boolean>();
  return {
    getFeatureFlagCache: jest.fn(async (companyId: string, featureKey: string) => {
      const key = `flags:${companyId}:${featureKey}`;
      return store.has(key) ? store.get(key) ?? null : null;
    }),
    setFeatureFlagCache: jest.fn(async (companyId: string, featureKey: string, enabled: boolean) => {
      const key = `flags:${companyId}:${featureKey}`;
      store.set(key, enabled);
    }),
    deleteFeatureFlagCache: jest.fn(async (companyId: string, featureKey: string) => {
      const key = `flags:${companyId}:${featureKey}`;
      store.delete(key);
    }),
  };
}

function makePrismaStub(feature: { key: string; defaultEnabled: boolean }, override: { enabled: boolean } | null) {
  return {
    feature: {
      findUniqueOrThrow: jest.fn(async () => feature),
      findMany: jest.fn(async () => [feature]),
    },
    companyFeatureFlag: {
      findUnique: jest.fn(async () => override),
      findMany: jest.fn(async () => (override ? [{ featureKey: feature.key, enabled: override.enabled }] : [])),
      upsert: jest.fn(async () => ({ companyId: 'c1', featureKey: feature.key, enabled: override?.enabled ?? true })),
    },
  };
}

class StubResolver implements PlanContextResolver {
  constructor(private readonly ctx: PlanContext) {}
  async getActivePlanContext(): Promise<PlanContext> {
    return this.ctx;
  }
}

describe('FeatureFlagService.isEnabled resolution order (TDD §7.2)', () => {
  it('override wins outright, even over an active plan that would otherwise grant it', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: false }, { enabled: true });
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: true, featureKeys: [], limits: {} });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.isEnabled('c1', 'AI_SCHEDULING')).toBe(true);
  });

  it('an active plan with an empty featureKeys list is a real restriction (does not fall back to defaultEnabled=true)', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: true }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: true, featureKeys: [], limits: {} });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.isEnabled('c1', 'AI_SCHEDULING')).toBe(false);
  });

  it('no active plan at all falls back to the catalog default', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: true }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: false, featureKeys: [], limits: {} });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.isEnabled('c1', 'AI_SCHEDULING')).toBe(true);
  });

  it('caches the resolved value and reads it back without re-querying Prisma', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: true }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: false, featureKeys: [], limits: {} });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    await service.isEnabled('c1', 'AI_SCHEDULING');
    await service.isEnabled('c1', 'AI_SCHEDULING');
    expect(prisma.feature.findUniqueOrThrow).toHaveBeenCalledTimes(1);
  });

  it('setOverride invalidates the cache synchronously with the write', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: false }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: false, featureKeys: [], limits: {} });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    await service.isEnabled('c1', 'AI_SCHEDULING'); // populates cache with "false"
    await service.setOverride('c1', 'AI_SCHEDULING', true, 'user-1');
    expect(cache.deleteFeatureFlagCache).toHaveBeenCalledWith('c1', 'AI_SCHEDULING');
  });
});

describe('FeatureFlagService.getAiGenerationMonthlyLimit (BILLING_FDD §14, product decision C6)', () => {
  it('resolves the active plan\'s aiGenerationsPerMonth (e.g. FREE tier)', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: false }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: true, featureKeys: [], limits: { aiGenerationsPerMonth: 10 } });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.getAiGenerationMonthlyLimit('c1')).toBe(10);
  });

  it('resolves a different, higher limit for a higher tier (e.g. PRO), proving quotas are plan-tiered', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: false }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: true, featureKeys: [], limits: { aiGenerationsPerMonth: 200 } });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.getAiGenerationMonthlyLimit('c1')).toBe(200);
  });

  it('returns null (unlimited) when the active plan has no configured cap (e.g. ENTERPRISE)', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: false }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: true, featureKeys: [], limits: {} });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.getAiGenerationMonthlyLimit('c1')).toBeNull();
  });

  it('returns null (unlimited) when there is no active plan context at all — distinct from an active plan with a cap of 0', async () => {
    const prisma = makePrismaStub({ key: 'AI_SCHEDULING', defaultEnabled: false }, null);
    const cache = makeCacheStub();
    const resolver = new StubResolver({ hasActivePlan: false, featureKeys: [], limits: { aiGenerationsPerMonth: 999 } });
    const service = new FeatureFlagService(prisma as any, cache as any, resolver);

    expect(await service.getAiGenerationMonthlyLimit('c1')).toBeNull();
  });
});
