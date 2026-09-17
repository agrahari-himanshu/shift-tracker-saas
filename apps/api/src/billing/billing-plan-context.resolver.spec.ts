import { BillingPlanContextResolver } from './billing-plan-context.resolver';

const FREE_PLAN = {
  key: 'FREE',
  featureKeys: [],
  maxRestaurants: 1,
  maxStaffPerRestaurant: 10,
};

function makePrismaStub(subscription: unknown, freePlan: unknown = FREE_PLAN) {
  return {
    subscription: {
      findFirst: jest.fn().mockResolvedValue(subscription),
    },
    plan: {
      findUniqueOrThrow: jest.fn().mockResolvedValue(freePlan),
    },
  };
}

describe('BillingPlanContextResolver (BILLING_FDD §8, feature-flags PlanContextResolver seam)', () => {
  it('falls through to the FREE plan (hasActivePlan:true) when the company has no live subscription (never created a Subscription row)', async () => {
    const prisma = makePrismaStub(null);
    const resolver = new BillingPlanContextResolver(prisma as any);

    const result = await resolver.getActivePlanContext('company-1');

    expect(result).toEqual({
      hasActivePlan: true,
      featureKeys: FREE_PLAN.featureKeys,
      limits: { maxRestaurants: FREE_PLAN.maxRestaurants, maxStaffPerRestaurant: FREE_PLAN.maxStaffPerRestaurant },
    });
    expect(prisma.plan.findUniqueOrThrow).toHaveBeenCalledWith({ where: { key: 'FREE' } });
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
    expect(prisma.plan.findUniqueOrThrow).not.toHaveBeenCalled();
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

  it("BILLING_FDD §8 lapse: a CANCELED subscription resolves to the FREE plan's featureKeys, not the previous paid plan's (Phase B2 task item 4)", async () => {
    // `findFirst`'s own `where: { status: { in: [...LIVE] } }` (asserted below) is what makes
    // this true in practice: a real Prisma query for a CANCELED row against that filter returns
    // null, exactly like the "never created a Subscription row" case — this test's stub mirrors
    // that by returning null (a CANCELED row would never be returned by such a `findFirst`),
    // proving the resolver falls through to the always-real FREE plan rather than re-reading the
    // previous paid plan.
    const prisma = makePrismaStub(null);
    const resolver = new BillingPlanContextResolver(prisma as any);

    const result = await resolver.getActivePlanContext('company-1');

    expect(result).toEqual({
      hasActivePlan: true,
      featureKeys: FREE_PLAN.featureKeys,
      limits: { maxRestaurants: FREE_PLAN.maxRestaurants, maxStaffPerRestaurant: FREE_PLAN.maxStaffPerRestaurant },
    });
  });

  it('a lapsed company (FREE fallback) and a live subscription with the same empty featureKeys are both hasActivePlan:true — "no plan" is never a real state here', async () => {
    const lapsed = await new BillingPlanContextResolver(makePrismaStub(null) as any).getActivePlanContext('c1');
    const activeButEmpty = await new BillingPlanContextResolver(
      makePrismaStub({ status: 'ACTIVE', plan: { featureKeys: [], maxRestaurants: null, maxStaffPerRestaurant: null } }) as any
    ).getActivePlanContext('c2');

    expect(lapsed.hasActivePlan).toBe(true);
    expect(activeButEmpty.hasActivePlan).toBe(true);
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
