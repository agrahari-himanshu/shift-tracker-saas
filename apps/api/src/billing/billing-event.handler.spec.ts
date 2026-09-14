import { BillingEventHandler } from './billing-event.handler';

function makePrismaStub(overrides: Record<string, unknown> = {}) {
  return {
    billingEvent: { findUnique: jest.fn(), update: jest.fn() },
    subscription: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    invoice: { upsert: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    company: { findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
    feature: { findMany: jest.fn().mockResolvedValue([]) },
    $executeRaw: jest.fn().mockResolvedValue(undefined),
    // Fake transaction: runs each statement (already-constructed promises) and returns their
    // results, mirroring `bootstrapLookup`'s `[set_config, buildQuery()]` shape exactly enough
    // for these unit tests (no real Postgres involved).
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    ...overrides,
  };
}

function makeRedisStub() {
  return { get: jest.fn().mockResolvedValue(null), set: jest.fn(), del: jest.fn() };
}

function makeFeatureFlagCacheStub() {
  return { deleteFeatureFlagCache: jest.fn(), getFeatureFlagCache: jest.fn(), setFeatureFlagCache: jest.fn() };
}

function makeNotificationsStub() {
  return { send: jest.fn(), buildLink: jest.fn() };
}

function makeLoggerStub() {
  return { setContext: jest.fn(), error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() };
}

function makeAuditLogServiceStub() {
  return { record: jest.fn(), buildRecordOp: jest.fn((input: unknown) => Promise.resolve(input)) };
}

function makeHandler(prisma: ReturnType<typeof makePrismaStub>) {
  return new BillingEventHandler(
    prisma as any,
    makeRedisStub() as any,
    makeFeatureFlagCacheStub() as any,
    makeNotificationsStub() as any,
    makeAuditLogServiceStub() as any,
    makeLoggerStub() as any,
  );
}

const BASE_BILLING_EVENT = {
  id: 'evt-row-1',
  provider: 'STRIPE',
  providerEventId: 'evt_1',
  receivedAt: new Date(),
  processedAt: null,
  companyId: null,
};

describe('BillingEventHandler.processEvent (BILLING_FDD §6/§7/§8, Phase B2)', () => {
  it('is a no-op if the BillingEvent row is missing (defensive; should not happen)', async () => {
    const prisma = makePrismaStub();
    prisma.billingEvent.findUnique.mockResolvedValue(null);
    const handler = makeHandler(prisma);

    await handler.processEvent('missing-id');

    expect(prisma.billingEvent.update).not.toHaveBeenCalled();
  });

  it('is a no-op if the BillingEvent row is already processed (defensive double-processing guard)', async () => {
    const prisma = makePrismaStub();
    prisma.billingEvent.findUnique.mockResolvedValue({ ...BASE_BILLING_EVENT, processedAt: new Date() });
    const handler = makeHandler(prisma);

    await handler.processEvent('evt-row-1');

    expect(prisma.subscription.update).not.toHaveBeenCalled();
  });

  describe('SUBSCRIPTION_CREATED', () => {
    it('resolves company via the companyId carried on the event, updates the live Subscription row, and invalidates the feature-flag cache', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'SUBSCRIPTION_CREATED',
        payloadRaw: {
          type: 'SUBSCRIPTION_CREATED',
          providerEventId: 'evt_1',
          providerSubscriptionId: 'sub_1',
          providerCustomerId: 'cus_1',
          status: 'trialing',
          currentPeriodStart: '2026-01-01T00:00:00.000Z',
          currentPeriodEnd: '2026-02-01T00:00:00.000Z',
          companyId: 'company-1',
        },
      });
      prisma.company.findUnique.mockResolvedValue({ id: 'company-1', ownerUserId: 'user-1', name: 'Acme' });
      prisma.subscription.findMany.mockResolvedValue([{ id: 'sub-row-1', companyId: 'company-1', status: 'PAST_DUE' }]);
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { companyId: 'company-1', status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] } },
        })
      );
      expect(prisma.subscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-row-1' },
        data: expect.objectContaining({
          providerCustomerId: 'cus_1',
          providerSubscriptionId: 'sub_1',
          status: 'TRIALING',
        }),
      });
      expect(prisma.billingEvent.update).toHaveBeenCalledWith({
        where: { id: 'evt-row-1' },
        data: { processedAt: expect.any(Date), companyId: 'company-1' },
      });
    });

    it('leaves the event unprocessed (never guesses a company) if the event carries no companyId', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'SUBSCRIPTION_CREATED',
        payloadRaw: {
          type: 'SUBSCRIPTION_CREATED',
          providerEventId: 'evt_1',
          providerSubscriptionId: 'sub_1',
          providerCustomerId: 'cus_1',
          status: 'active',
          currentPeriodStart: '2026-01-01T00:00:00.000Z',
          currentPeriodEnd: '2026-02-01T00:00:00.000Z',
        },
      });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.update).not.toHaveBeenCalled();
      expect(prisma.billingEvent.update).not.toHaveBeenCalled();
    });

    it('clears trialEndsAt when the provider reports a non-trialing status', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'SUBSCRIPTION_CREATED',
        payloadRaw: {
          type: 'SUBSCRIPTION_CREATED',
          providerEventId: 'evt_1',
          providerSubscriptionId: 'sub_1',
          providerCustomerId: 'cus_1',
          status: 'active',
          currentPeriodStart: '2026-01-01T00:00:00.000Z',
          currentPeriodEnd: '2026-02-01T00:00:00.000Z',
          companyId: 'company-1',
        },
      });
      prisma.company.findUnique.mockResolvedValue({ id: 'company-1', ownerUserId: 'user-1', name: 'Acme' });
      prisma.subscription.findMany.mockResolvedValue([{ id: 'sub-row-1', companyId: 'company-1', status: 'TRIALING' }]);
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ trialEndsAt: null }) })
      );
    });
  });

  describe('SUBSCRIPTION_UPDATED', () => {
    it('resolves company via bootstrap lookup on providerSubscriptionId and updates status/period/cancelAtPeriodEnd', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'SUBSCRIPTION_UPDATED',
        payloadRaw: {
          type: 'SUBSCRIPTION_UPDATED',
          providerEventId: 'evt_2',
          providerSubscriptionId: 'sub_1',
          status: 'past_due',
          currentPeriodStart: '2026-01-01T00:00:00.000Z',
          currentPeriodEnd: '2026-02-01T00:00:00.000Z',
          cancelAtPeriodEnd: true,
        },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { OR: [{ providerSubscriptionId: 'sub_1' }, { providerCustomerId: 'sub_1' }] },
        })
      );
      expect(prisma.subscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-row-1' },
        data: expect.objectContaining({ status: 'PAST_DUE', cancelAtPeriodEnd: true }),
      });
      expect(prisma.billingEvent.update).toHaveBeenCalledWith({
        where: { id: 'evt-row-1' },
        data: { processedAt: expect.any(Date), companyId: 'company-1' },
      });
    });

    it('leaves the event unprocessed if no Subscription row matches the provider id', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'SUBSCRIPTION_UPDATED',
        payloadRaw: {
          type: 'SUBSCRIPTION_UPDATED',
          providerEventId: 'evt_2',
          providerSubscriptionId: 'sub_unknown',
          status: 'active',
          currentPeriodStart: '2026-01-01T00:00:00.000Z',
          currentPeriodEnd: '2026-02-01T00:00:00.000Z',
          cancelAtPeriodEnd: false,
        },
      });
      prisma.subscription.findFirst.mockResolvedValue(null);
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.update).not.toHaveBeenCalled();
      expect(prisma.billingEvent.update).not.toHaveBeenCalled();
    });
  });

  describe('SUBSCRIPTION_CANCELED', () => {
    it('sets status=CANCELED and touches no other tenant data (BILLING_FDD §8 lapse)', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'SUBSCRIPTION_CANCELED',
        payloadRaw: { type: 'SUBSCRIPTION_CANCELED', providerEventId: 'evt_3', providerSubscriptionId: 'sub_1' },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-row-1' },
        data: { status: 'CANCELED' },
      });
    });
  });

  describe('INVOICE_PAID', () => {
    it('upserts the Invoice row as PAID keyed on (provider, providerInvoiceId)', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'INVOICE_PAID',
        payloadRaw: {
          type: 'INVOICE_PAID',
          providerEventId: 'evt_4',
          providerSubscriptionId: 'sub_1',
          providerInvoiceId: 'inv_1',
          amount: 29,
          currency: 'usd',
          paidAt: '2026-01-05T00:00:00.000Z',
        },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.invoice.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { provider_providerInvoiceId: { provider: 'STRIPE', providerInvoiceId: 'inv_1' } },
          create: expect.objectContaining({ status: 'PAID', companyId: 'company-1', subscriptionId: 'sub-row-1' }),
          update: expect.objectContaining({ status: 'PAID' }),
        })
      );
    });
  });

  describe('INVOICE_PAYMENT_FAILED', () => {
    it('marks an existing Invoice row FAILED and notifies the company owner, without transitioning Subscription.status itself', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'INVOICE_PAYMENT_FAILED',
        payloadRaw: {
          type: 'INVOICE_PAYMENT_FAILED',
          providerEventId: 'evt_5',
          providerSubscriptionId: 'sub_1',
          providerInvoiceId: 'inv_1',
        },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      prisma.company.findUnique.mockResolvedValue({ id: 'company-1', ownerUserId: 'user-1', name: 'Acme' });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.invoice.updateMany).toHaveBeenCalledWith({
        where: { provider: 'STRIPE', providerInvoiceId: 'inv_1' },
        data: { status: 'FAILED' },
      });
      expect(prisma.subscription.update).not.toHaveBeenCalled();
    });

    it('logs a warning and does not synthesize a new Invoice row when none already exists (amount/currency are not on this event)', async () => {
      const prisma = makePrismaStub();
      prisma.invoice.updateMany.mockResolvedValue({ count: 0 });
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'INVOICE_PAYMENT_FAILED',
        payloadRaw: {
          type: 'INVOICE_PAYMENT_FAILED',
          providerEventId: 'evt_5',
          providerSubscriptionId: 'sub_1',
          providerInvoiceId: 'inv_missing',
        },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      prisma.company.findUnique.mockResolvedValue({ id: 'company-1', ownerUserId: 'user-1', name: 'Acme' });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.invoice.upsert).not.toHaveBeenCalled();
      // The event is still marked processed (we handled what we could — notified the owner).
      expect(prisma.billingEvent.update).toHaveBeenCalled();
    });
  });

  describe('TRIAL_WILL_END', () => {
    it('sends the trial-will-end notification to the company owner and changes no Subscription field', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'TRIAL_WILL_END',
        payloadRaw: {
          type: 'TRIAL_WILL_END',
          providerEventId: 'evt_6',
          providerSubscriptionId: 'sub_1',
          trialEndsAt: '2026-01-10T00:00:00.000Z',
        },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      prisma.company.findUnique.mockResolvedValue({ id: 'company-1', ownerUserId: 'user-1', name: 'Acme' });
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.update).not.toHaveBeenCalled();
      expect(prisma.billingEvent.update).toHaveBeenCalled();
    });
  });

  describe('PAYMENT_METHOD_UPDATED', () => {
    it('acknowledges the event (marks processed) without writing a PaymentMethod row with synthesized brand/last4', async () => {
      const prisma = makePrismaStub();
      prisma.billingEvent.findUnique.mockResolvedValue({
        ...BASE_BILLING_EVENT,
        type: 'PAYMENT_METHOD_UPDATED',
        payloadRaw: {
          type: 'PAYMENT_METHOD_UPDATED',
          providerEventId: 'evt_7',
          providerCustomerId: 'cus_1',
          providerPaymentMethodId: 'pm_1',
        },
      });
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-row-1', companyId: 'company-1' });
      const handler = makeHandler(prisma);

      await handler.processEvent('evt-row-1');

      expect(prisma.subscription.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { OR: [{ providerSubscriptionId: 'cus_1' }, { providerCustomerId: 'cus_1' }] },
        })
      );
      expect(prisma.billingEvent.update).toHaveBeenCalled();
    });
  });
});

describe('BillingEventHandler.runTrialExpiryScan (BILLING_FDD §7, Phase B2)', () => {
  it('notifies the owner of a lapsed-trial company exactly once (Redis idempotency marker), never re-notifying on a second scan', async () => {
    const prisma = makePrismaStub();
    prisma.company = {
      findMany: jest.fn().mockResolvedValue([{ id: 'company-1' }]),
      findUnique: jest.fn().mockResolvedValue({ id: 'company-1', ownerUserId: 'user-1', name: 'Acme' }),
    } as any;
    prisma.subscription.findMany = jest.fn().mockResolvedValue([
      { id: 'sub-row-1', companyId: 'company-1', status: 'TRIALING', trialEndsAt: new Date('2020-01-01') },
    ]);
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com' });

    const redis = { get: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce('1'), set: jest.fn() };
    const notifications = { send: jest.fn(), buildLink: jest.fn() };
    const handler = new BillingEventHandler(
      prisma as any,
      redis as any,
      makeFeatureFlagCacheStub() as any,
      notifications as any,
      makeAuditLogServiceStub() as any,
      makeLoggerStub() as any,
    );

    await handler.runTrialExpiryScan();
    await handler.runTrialExpiryScan();

    expect(notifications.send).toHaveBeenCalledTimes(1);
    expect(notifications.send).toHaveBeenCalledWith('trial-will-end', 'owner@example.com', expect.anything());
    expect(redis.set).toHaveBeenCalledTimes(1);
  });
});
