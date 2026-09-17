import { ConfigService } from '@nestjs/config';
import { StripeAdapter } from './stripe.adapter';
import type { Company } from '@prisma/client';

function makeConfig(values: Record<string, string> = {}): ConfigService {
  const defaults: Record<string, string> = {
    STRIPE_SECRET_KEY: 'sk_test_123',
    STRIPE_WEBHOOK_SECRET: 'whsec_123',
    APP_BASE_URL: 'https://app.example.com',
    ...values,
  };
  return { get: (key: string) => defaults[key] } as unknown as ConfigService;
}

function makeCompany(overrides: Partial<Company> = {}): Company {
  return {
    id: 'company-1',
    name: 'Acme Restaurants',
    slug: 'acme-restaurants',
    status: 'ACTIVE',
    planStatus: 'NONE',
    ownerUserId: 'user-1',
    isDeleted: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Company;
}

const plan = {
  id: 'plan-1',
  key: 'PRO',
  name: 'Pro',
  priceAmount: '29.00',
  currency: 'usd',
  billingInterval: 'MONTHLY' as const,
  trialDays: 14,
};

describe('StripeAdapter (BILLING_FDD §5/§9 contract, Phase B0)', () => {
  it('createCustomer maps the Stripe customer id into the normalized shape', async () => {
    const stripeClientStub = {
      customers: { create: jest.fn().mockResolvedValue({ id: 'cus_123' }) },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    const result = await adapter.createCustomer(makeCompany());

    expect(result).toEqual({ providerCustomerId: 'cus_123' });
    expect(stripeClientStub.customers.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Acme Restaurants',
        metadata: { companyId: 'company-1' },
      })
    );
  });

  it('createCheckoutSession returns a usable checkout URL', async () => {
    const stripeClientStub = {
      checkout: {
        sessions: {
          create: jest.fn().mockResolvedValue({
            url: 'https://checkout.stripe.com/session_abc',
          }),
        },
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    const result = await adapter.createCheckoutSession(makeCompany(), plan);

    expect(result).toEqual({
      checkoutUrl: 'https://checkout.stripe.com/session_abc',
    });
    expect(stripeClientStub.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'subscription',
        metadata: { companyId: 'company-1', planId: 'plan-1' },
        // Phase B2 — must also land on `subscription_data.metadata` so the resulting
        // `customer.subscription.created` webhook object carries `companyId` (see
        // `parseWebhookEvent`'s SUBSCRIPTION_CREATED mapping).
        subscription_data: expect.objectContaining({
          metadata: { companyId: 'company-1', planId: 'plan-1' },
        }),
      })
    );
  });

  it('createCheckoutSession throws if Stripe returns no checkout URL', async () => {
    const stripeClientStub = {
      checkout: {
        sessions: { create: jest.fn().mockResolvedValue({ url: null }) },
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    await expect(adapter.createCheckoutSession(makeCompany(), plan)).rejects.toThrow();
  });

  it('cancelSubscription sets cancel_at_period_end when atPeriodEnd=true, without hard-canceling', async () => {
    const stripeClientStub = {
      subscriptions: {
        update: jest.fn().mockResolvedValue({}),
        cancel: jest.fn().mockResolvedValue({}),
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    await adapter.cancelSubscription('sub_123', true);

    expect(stripeClientStub.subscriptions.update).toHaveBeenCalledWith('sub_123', {
      cancel_at_period_end: true,
    });
    expect(stripeClientStub.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it('cancelSubscription cancels immediately when atPeriodEnd=false', async () => {
    const stripeClientStub = {
      subscriptions: {
        update: jest.fn().mockResolvedValue({}),
        cancel: jest.fn().mockResolvedValue({}),
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    await adapter.cancelSubscription('sub_123', false);

    expect(stripeClientStub.subscriptions.cancel).toHaveBeenCalledWith('sub_123');
    expect(stripeClientStub.subscriptions.update).not.toHaveBeenCalled();
  });

  it('cancelSubscription is idempotent: a second call against an already-canceled subscription does not throw', async () => {
    const stripeClientStub = {
      subscriptions: {
        update: jest.fn(),
        cancel: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockRejectedValueOnce(
            Object.assign(new Error('already canceled'), {
              code: 'resource_missing',
            })
          ),
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    await adapter.cancelSubscription('sub_123', false);
    await expect(adapter.cancelSubscription('sub_123', false)).resolves.toBeUndefined();
  });

  it('changePlan returns an effectiveAt (Stripe prorates immediately, per BILLING_FDD §5)', async () => {
    const stripeClientStub = {
      subscriptions: {
        retrieve: jest.fn().mockResolvedValue({ items: { data: [{ id: 'si_123' }] } }),
        update: jest.fn().mockResolvedValue({}),
      },
      prices: { create: jest.fn().mockResolvedValue({ id: 'price_123' }) },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    const before = Date.now();
    const result = await adapter.changePlan('sub_123', plan, {
      ...plan,
      key: 'ENTERPRISE',
    });

    expect(result.effectiveAt).toBeInstanceOf(Date);
    expect(result.effectiveAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(stripeClientStub.subscriptions.update).toHaveBeenCalledWith(
      'sub_123',
      expect.objectContaining({
        items: [{ id: 'si_123', price: 'price_123' }],
        proration_behavior: 'always_invoice',
      })
    );
  });

  it('verifyWebhookSignature returns true for a signature Stripe accepts', () => {
    const stripeClientStub = {
      webhooks: {
        constructEvent: jest.fn().mockReturnValue({
          id: 'evt_1',
          type: 'customer.subscription.created',
        }),
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    const result = adapter.verifyWebhookSignature(Buffer.from('{}'), {
      'stripe-signature': 'sig_valid',
    });

    expect(result).toBe(true);
  });

  it('verifyWebhookSignature returns false (never throws) when Stripe rejects the signature', () => {
    const stripeClientStub = {
      webhooks: {
        constructEvent: jest.fn(() => {
          throw new Error('invalid signature');
        }),
      },
    };
    const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

    const result = adapter.verifyWebhookSignature(Buffer.from('{}'), {
      'stripe-signature': 'sig_bad',
    });

    expect(result).toBe(false);
  });

  describe('parseWebhookEvent maps every Stripe event type to its normalized shape', () => {
    function stubWithEvent(event: Record<string, unknown>) {
      return {
        webhooks: { constructEvent: jest.fn().mockReturnValue(event) },
      };
    }

    it('customer.subscription.created -> SUBSCRIPTION_CREATED', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_1',
        type: 'customer.subscription.created',
        data: {
          object: {
            id: 'sub_1',
            customer: 'cus_1',
            status: 'trialing',
            current_period_start: 1700000000,
            current_period_end: 1700100000,
            metadata: { companyId: 'company-1', planId: 'plan-1' },
          },
        },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'SUBSCRIPTION_CREATED',
        providerEventId: 'evt_1',
        providerSubscriptionId: 'sub_1',
        providerCustomerId: 'cus_1',
        status: 'trialing',
        currentPeriodStart: new Date(1700000000 * 1000),
        currentPeriodEnd: new Date(1700100000 * 1000),
        companyId: 'company-1',
      });
    });

    it('customer.subscription.created -> SUBSCRIPTION_CREATED with companyId undefined when no metadata is present (e.g. a subscription created outside our own checkout flow)', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_1b',
        type: 'customer.subscription.created',
        data: {
          object: {
            id: 'sub_1',
            customer: 'cus_1',
            status: 'trialing',
            current_period_start: 1700000000,
            current_period_end: 1700100000,
          },
        },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect((result as { companyId?: string }).companyId).toBeUndefined();
    });

    it('customer.subscription.updated -> SUBSCRIPTION_UPDATED', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_2',
        type: 'customer.subscription.updated',
        data: {
          object: {
            id: 'sub_1',
            status: 'active',
            current_period_start: 1700000000,
            current_period_end: 1700100000,
            cancel_at_period_end: true,
          },
        },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'SUBSCRIPTION_UPDATED',
        providerEventId: 'evt_2',
        providerSubscriptionId: 'sub_1',
        status: 'active',
        currentPeriodStart: new Date(1700000000 * 1000),
        currentPeriodEnd: new Date(1700100000 * 1000),
        cancelAtPeriodEnd: true,
      });
    });

    it('customer.subscription.deleted -> SUBSCRIPTION_CANCELED', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_3',
        type: 'customer.subscription.deleted',
        data: { object: { id: 'sub_1' } },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'SUBSCRIPTION_CANCELED',
        providerEventId: 'evt_3',
        providerSubscriptionId: 'sub_1',
      });
    });

    it('invoice.paid -> INVOICE_PAID', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_4',
        type: 'invoice.paid',
        data: {
          object: {
            id: 'in_1',
            subscription: 'sub_1',
            amount_paid: 2900,
            currency: 'usd',
            status_transitions: { paid_at: 1700000000 },
          },
        },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'INVOICE_PAID',
        providerEventId: 'evt_4',
        providerSubscriptionId: 'sub_1',
        providerInvoiceId: 'in_1',
        amount: 29,
        currency: 'usd',
        paidAt: new Date(1700000000 * 1000),
      });
    });

    it('invoice.payment_failed -> INVOICE_PAYMENT_FAILED', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_5',
        type: 'invoice.payment_failed',
        data: { object: { id: 'in_1', subscription: 'sub_1' } },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'INVOICE_PAYMENT_FAILED',
        providerEventId: 'evt_5',
        providerSubscriptionId: 'sub_1',
        providerInvoiceId: 'in_1',
      });
    });

    it('customer.subscription.trial_will_end -> TRIAL_WILL_END', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_6',
        type: 'customer.subscription.trial_will_end',
        data: { object: { id: 'sub_1', trial_end: 1700000000 } },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'TRIAL_WILL_END',
        providerEventId: 'evt_6',
        providerSubscriptionId: 'sub_1',
        trialEndsAt: new Date(1700000000 * 1000),
      });
    });

    it('payment_method.attached -> PAYMENT_METHOD_UPDATED', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_7',
        type: 'payment_method.attached',
        data: { object: { id: 'pm_1', customer: 'cus_1' } },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      const result = adapter.parseWebhookEvent(Buffer.from('{}'), {
        'stripe-signature': 'sig',
      });

      expect(result).toEqual({
        type: 'PAYMENT_METHOD_UPDATED',
        providerEventId: 'evt_7',
        providerCustomerId: 'cus_1',
        providerPaymentMethodId: 'pm_1',
      });
    });

    it('throws on an event type with no normalized mapping, rather than silently guessing one', () => {
      const stripeClientStub = stubWithEvent({
        id: 'evt_8',
        type: 'charge.refunded',
        data: { object: {} },
      });
      const adapter = new StripeAdapter(makeConfig(), stripeClientStub as any);

      expect(() =>
        adapter.parseWebhookEvent(Buffer.from('{}'), {
          'stripe-signature': 'sig',
        })
      ).toThrow();
    });
  });
});
