import { BillingPlanContextResolver } from './billing-plan-context.resolver';

function makePrismaStub(subscription: unknown) {
  return {
    subscription: {
      findFirst: jest.fn().mockResolvedValue(subscription),
    },
  };
}

describe('BillingPlanContextResolver (BILLING_FDD §8, feature-flags PlanContextResolver seam)', () => {
  it('returns hasActivePlan:false when the company has no live subscription (never created a Subscription row)', async () => {
    const prisma = makePrismaStub(null);
    const resolver = new BillingPlanContextResolver(prisma as any);

    const result = await resolver.getActivePlanContext('company-1');

    expect(result).toEqual({
      hasActivePlan: false,
      featureKeys: [],
      limits: {},
    });
  });

  it('returns hasActivePlan:true with the plan featureKeys/limits for a TRIALING subscription', async () => {
    const prisma = makePrismaStub({
      status: 'TRIALING',
      plan: {
        featureKeys: ['AI_SCHEDULING'],
        maxRestaurants: 3,
        maxStaffPerRestaurant: 25,
      },
    });
    const resolver = new BillingPlanContextResolver(prisma as any);

    const result = await resolver.getActivePlanContext('company-1');

    expect(result).toEqual({
      hasActivePlan: true,
      featureKeys: ['AI_SCHEDULING'],
      limits: { maxRestaurants: 3, maxStaffPerRestaurant: 25 },
    });
  });

  it('an active plan with an empty featureKeys array is still hasActivePlan:true (a real restriction, not "no plan")', async () => {
    const prisma = makePrismaStub({
      status: 'ACTIVE',
      plan: {
        featureKeys: [],
        maxRestaurants: null,
        maxStaffPerRestaurant: null,
      },
    });
    const resolver = new BillingPlanContextResolver(prisma as any);

    const result = await resolver.getActivePlanContext('company-1');

    expect(result.hasActivePlan).toBe(true);
    expect(result.featureKeys).toEqual([]);
    expect(result.limits).toEqual({
      maxRestaurants: undefined,
      maxStaffPerRestaurant: undefined,
    });
  });

  it('only queries subscriptions in the live statuses (TRIALING/ACTIVE/PAST_DUE), never CANCELED', async () => {
    const prisma = makePrismaStub(null);
    const resolver = new BillingPlanContextResolver(prisma as any);

    await resolver.getActivePlanContext('company-1');

    expect(prisma.subscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: 'company-1',
          status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] },
        },
      })
    );
  });
});
