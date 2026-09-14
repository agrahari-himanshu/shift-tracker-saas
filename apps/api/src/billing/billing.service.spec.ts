import { ConflictException, NotFoundException } from '@nestjs/common';
import { BillingService } from './billing.service';

function makeAdapterStub() {
  return {
    createCustomer: jest.fn(),
    createCheckoutSession: jest.fn(),
    cancelSubscription: jest.fn(),
    changePlan: jest.fn(),
    verifyWebhookSignature: jest.fn(),
    parseWebhookEvent: jest.fn(),
  };
}

/**
 * Stubs `PaymentProviderFactory` (BILLING_FDD §5 Phase B1) rather than a single injected
 * adapter — `forCompany`/`resolve` both just return whatever adapter stub the test constructed,
 * so these tests exercise "BillingService goes through the factory" without caring which
 * concrete provider it resolves to.
 */
function makeProviderFactoryStub(adapter: ReturnType<typeof makeAdapterStub>) {
  return {
    resolve: jest.fn().mockReturnValue(adapter),
    forCompany: jest.fn().mockReturnValue(adapter),
  };
}

function makePrismaStub(
  subscription: unknown = null,
  company: unknown = { id: 'company-1', name: 'Acme', paymentProvider: 'STRIPE' }
) {
  return {
    subscription: { findFirst: jest.fn().mockResolvedValue(subscription) },
    company: { findUniqueOrThrow: jest.fn().mockResolvedValue(company) },
    plan: { findUniqueOrThrow: jest.fn() },
  };
}

function makeResolverStub(ctx: unknown) {
  return { getActivePlanContext: jest.fn().mockResolvedValue(ctx) };
}

const liveSubscription = {
  id: 'sub-row-1',
  companyId: 'company-1',
  providerSubscriptionId: 'sub_stripe_1',
  status: 'ACTIVE',
  plan: {
    id: 'plan-2',
    key: 'ENTERPRISE',
    name: 'Enterprise',
    priceAmount: '99.00',
    currency: 'usd',
    billingInterval: 'MONTHLY',
    trialDays: 0,
  },
};

describe('BillingService (BILLING_FDD §5/§9, Phase B0)', () => {
  it('getActivePlanContext delegates to the injected PlanContextResolver verbatim', async () => {
    const ctx = {
      hasActivePlan: true,
      featureKeys: ['AI_SCHEDULING'],
      limits: {},
    };
    const resolver = makeResolverStub(ctx);
    const service = new BillingService(
      makePrismaStub() as any,
      makeProviderFactoryStub(makeAdapterStub()) as any,
      resolver as any
    );

    const result = await service.getActivePlanContext('company-1');

    expect(result).toBe(ctx);
    expect(resolver.getActivePlanContext).toHaveBeenCalledWith('company-1');
  });

  it('startCheckout fetches the company and target plan, then delegates to the adapter', async () => {
    const adapter = makeAdapterStub();
    adapter.createCheckoutSession.mockResolvedValue({
      checkoutUrl: 'https://checkout.stripe.com/x',
    });
    const prisma = makePrismaStub();
    prisma.plan.findUniqueOrThrow.mockResolvedValue({
      id: 'plan-2',
      key: 'ENTERPRISE',
      name: 'Enterprise',
      priceAmount: '99.00',
      currency: 'usd',
      billingInterval: 'MONTHLY',
      trialDays: 0,
    });
    const service = new BillingService(
      prisma as any,
      makeProviderFactoryStub(adapter) as any,
      makeResolverStub(null) as any
    );

    const result = await service.startCheckout('company-1', 'ENTERPRISE');

    expect(result).toEqual({ checkoutUrl: 'https://checkout.stripe.com/x' });
    expect(adapter.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'company-1', name: 'Acme' }),
      expect.objectContaining({ key: 'ENTERPRISE' })
    );
  });

  it('startCheckout resolves the adapter via PaymentProviderFactory.forCompany, not a hardcoded adapter (BILLING_FDD §5 Phase B1)', async () => {
    const adapter = makeAdapterStub();
    adapter.createCheckoutSession.mockResolvedValue({ checkoutUrl: 'https://checkout.razorpay.com/x' });
    const prisma = makePrismaStub(null, { id: 'company-1', name: 'Acme', paymentProvider: 'RAZORPAY' });
    prisma.plan.findUniqueOrThrow.mockResolvedValue({
      id: 'plan-2',
      key: 'ENTERPRISE',
      name: 'Enterprise',
      priceAmount: '99.00',
      currency: 'usd',
      billingInterval: 'MONTHLY',
      trialDays: 0,
    });
    const providerFactory = makeProviderFactoryStub(adapter);
    const service = new BillingService(prisma as any, providerFactory as any, makeResolverStub(null) as any);

    await service.startCheckout('company-1', 'ENTERPRISE');

    expect(providerFactory.forCompany).toHaveBeenCalledWith(
      expect.objectContaining({ paymentProvider: 'RAZORPAY' })
    );
  });

  it('cancelSubscription looks up the company live subscription and delegates providerSubscriptionId to the adapter', async () => {
    const adapter = makeAdapterStub();
    const prisma = makePrismaStub(liveSubscription);
    const service = new BillingService(
      prisma as any,
      makeProviderFactoryStub(adapter) as any,
      makeResolverStub(null) as any
    );

    await service.cancelSubscription('company-1', true);

    expect(adapter.cancelSubscription).toHaveBeenCalledWith('sub_stripe_1', true);
  });

  it('cancelSubscription throws NotFoundException (never a raw error) when the company has no live subscription', async () => {
    const adapter = makeAdapterStub();
    const prisma = makePrismaStub(null);
    const service = new BillingService(
      prisma as any,
      makeProviderFactoryStub(adapter) as any,
      makeResolverStub(null) as any
    );

    await expect(service.cancelSubscription('company-1', true)).rejects.toThrow(NotFoundException);
    expect(adapter.cancelSubscription).not.toHaveBeenCalled();
  });

  it('cancelSubscription fails closed (ConflictException, never forwarding null) when the live subscription has no real providerSubscriptionId yet', async () => {
    const adapter = makeAdapterStub();
    const prisma = makePrismaStub({ ...liveSubscription, providerSubscriptionId: null });
    const service = new BillingService(
      prisma as any,
      makeProviderFactoryStub(adapter) as any,
      makeResolverStub(null) as any
    );

    await expect(service.cancelSubscription('company-1', true)).rejects.toThrow(ConflictException);
    expect(adapter.cancelSubscription).not.toHaveBeenCalled();
  });

  it('changePlan fails closed (ConflictException, never forwarding null) when the live subscription has no real providerSubscriptionId yet', async () => {
    const adapter = makeAdapterStub();
    const prisma = makePrismaStub({ ...liveSubscription, providerSubscriptionId: null });
    const service = new BillingService(
      prisma as any,
      makeProviderFactoryStub(adapter) as any,
      makeResolverStub(null) as any
    );

    await expect(service.changePlan('company-1', 'PRO' as never)).rejects.toThrow(ConflictException);
    expect(adapter.changePlan).not.toHaveBeenCalled();
  });

  it('changePlan resolves the new plan and delegates the current providerSubscriptionId + new plan to the adapter', async () => {
    const adapter = makeAdapterStub();
    adapter.changePlan.mockResolvedValue({
      effectiveAt: new Date('2026-01-01T00:00:00Z'),
    });
    const prisma = makePrismaStub(liveSubscription);
    prisma.plan.findUniqueOrThrow.mockResolvedValue({
      id: 'plan-3',
      key: 'PRO',
      name: 'Pro',
      priceAmount: '29.00',
      currency: 'usd',
      billingInterval: 'MONTHLY',
      trialDays: 14,
    });
    const service = new BillingService(
      prisma as any,
      makeProviderFactoryStub(adapter) as any,
      makeResolverStub(null) as any
    );

    const result = await service.changePlan('company-1', 'PRO');

    expect(result).toEqual({ effectiveAt: new Date('2026-01-01T00:00:00Z') });
    expect(adapter.changePlan).toHaveBeenCalledWith(
      'sub_stripe_1',
      expect.objectContaining({ key: 'ENTERPRISE' }),
      expect.objectContaining({ key: 'PRO' })
    );
  });
});
