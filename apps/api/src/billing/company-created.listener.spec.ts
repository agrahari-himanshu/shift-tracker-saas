import { CompanyCreatedListener } from './company-created.listener';

function makeLoggerStub() {
  return { setContext: jest.fn(), error: jest.fn() };
}

function makePrismaStub(plan: unknown, paymentProvider: string = 'STRIPE') {
  return {
    plan: { findUnique: jest.fn().mockResolvedValue(plan) },
    company: {
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'company-1', paymentProvider }),
    },
    subscription: { create: jest.fn().mockResolvedValue({}) },
  };
}

const FREE_PLAN = { id: 'plan-free', key: 'FREE', trialDays: 0 };
const PRO_PLAN = { id: 'plan-pro', key: 'PRO', trialDays: 14 };

describe('CompanyCreatedListener (BILLING_FDD §7 / TDD §7.4)', () => {
  it('creates an ACTIVE, trialEndsAt=null Subscription for a no-requestedPlanKey signup (resolves to FREE, trialDays=0)', async () => {
    const prisma = makePrismaStub(FREE_PLAN);
    const listener = new CompanyCreatedListener(prisma as any, makeLoggerStub() as any);

    await listener.handleCompanyCreated({ companyId: 'company-1', ownerUserId: 'user-1' });

    expect(prisma.plan.findUnique).toHaveBeenCalledWith({ where: { key: 'FREE' } });
    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 'company-1',
        planId: 'plan-free',
        provider: 'STRIPE',
        providerCustomerId: null,
        providerSubscriptionId: null,
        status: 'ACTIVE',
        trialEndsAt: null,
      }),
    });
  });

  it('creates a TRIALING Subscription with trialEndsAt = now + plan.trialDays for a requestedPlanKey with trialDays > 0', async () => {
    const prisma = makePrismaStub(PRO_PLAN);
    const listener = new CompanyCreatedListener(prisma as any, makeLoggerStub() as any);

    const before = Date.now();
    await listener.handleCompanyCreated({ companyId: 'company-2', ownerUserId: 'user-2', requestedPlanKey: 'PRO' });
    const after = Date.now();

    expect(prisma.plan.findUnique).toHaveBeenCalledWith({ where: { key: 'PRO' } });
    const call = (prisma.subscription.create as jest.Mock).mock.calls[0][0];
    expect(call.data.status).toBe('TRIALING');
    expect(call.data.providerCustomerId).toBeNull();
    expect(call.data.providerSubscriptionId).toBeNull();
    const trialEndsAt = (call.data.trialEndsAt as Date).getTime();
    expect(trialEndsAt).toBeGreaterThanOrEqual(before + 14 * 24 * 60 * 60 * 1000 - 1000);
    expect(trialEndsAt).toBeLessThanOrEqual(after + 14 * 24 * 60 * 60 * 1000 + 1000);
  });

  it('logs and does not create a Subscription for an unknown requestedPlanKey rather than silently falling back to FREE', async () => {
    const prisma = makePrismaStub(null);
    const logger = makeLoggerStub();
    const listener = new CompanyCreatedListener(prisma as any, logger as any);

    await listener.handleCompanyCreated({ companyId: 'company-3', ownerUserId: 'user-3', requestedPlanKey: 'NONEXISTENT' as never });

    expect(prisma.subscription.create).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalled();
  });

  it('reads Subscription.provider from Company.paymentProvider rather than hardcoding STRIPE (BILLING_FDD §5 Phase B1)', async () => {
    const prisma = makePrismaStub(FREE_PLAN, 'RAZORPAY');
    const listener = new CompanyCreatedListener(prisma as any, makeLoggerStub() as any);

    await listener.handleCompanyCreated({ companyId: 'company-1', ownerUserId: 'user-1' });

    expect(prisma.subscription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ provider: 'RAZORPAY' }),
    });
  });

  it('logs and swallows an unexpected DB error instead of rejecting -- AuthService.signup awaits emitAsync, so a rejection here would fail an already-committed signup response (TDD §7.4)', async () => {
    const prisma = makePrismaStub(FREE_PLAN);
    (prisma.subscription.create as jest.Mock).mockRejectedValue(new Error('connection reset'));
    const logger = makeLoggerStub();
    const listener = new CompanyCreatedListener(prisma as any, logger as any);

    await expect(
      listener.handleCompanyCreated({ companyId: 'company-4', ownerUserId: 'user-4' }),
    ).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'company-4' }),
      expect.stringContaining('failed to create initial Subscription'),
    );
  });
});
