import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import { RazorpayAdapter } from './razorpay.adapter';
import type { Company } from '@prisma/client';

function makeConfig(values: Record<string, string> = {}): ConfigService {
  const defaults: Record<string, string> = {
    RAZORPAY_KEY_ID: 'rzp_test_123',
    RAZORPAY_KEY_SECRET: 'secret_123',
    RAZORPAY_WEBHOOK_SECRET: 'whsec_123',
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
    paymentProvider: 'RAZORPAY',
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

describe('RazorpayAdapter (BILLING_FDD §5/§9, Phase B1 contract)', () => {
  it('createCustomer maps the Razorpay customer id into the normalized shape', async () => {
    const razorpayClientStub = {
      customers: { create: jest.fn().mockResolvedValue({ id: 'cust_123' }) },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    const result = await adapter.createCustomer(makeCompany());

    expect(result).toEqual({ providerCustomerId: 'cust_123' });
    expect(razorpayClientStub.customers.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Acme Restaurants',
        notes: { companyId: 'company-1' },
      })
    );
  });

  it('createCheckoutSession returns a usable checkout URL (Razorpay subscription short_url)', async () => {
    const razorpayClientStub = {
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_1' }) },
      subscriptions: {
        create: jest.fn().mockResolvedValue({
          short_url: 'https://rzp.io/i/abc123',
        }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    const result = await adapter.createCheckoutSession(makeCompany(), plan);

    expect(result).toEqual({ checkoutUrl: 'https://rzp.io/i/abc123' });
    expect(razorpayClientStub.subscriptions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        plan_id: 'plan_rzp_1',
        notes: { companyId: 'company-1', planId: 'plan-1' },
      })
    );
  });

  it('createCheckoutSession throws if Razorpay returns no checkout URL', async () => {
    const razorpayClientStub = {
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_1' }) },
      subscriptions: {
        create: jest.fn().mockResolvedValue({ short_url: null }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    await expect(adapter.createCheckoutSession(makeCompany(), plan)).rejects.toThrow();
  });

  it('cancelSubscription passes atPeriodEnd=true straight through as cancelAtCycleEnd', async () => {
    const razorpayClientStub = {
      subscriptions: { cancel: jest.fn().mockResolvedValue({}) },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    await adapter.cancelSubscription('sub_123', true);

    expect(razorpayClientStub.subscriptions.cancel).toHaveBeenCalledWith('sub_123', true);
  });

  it('cancelSubscription cancels immediately when atPeriodEnd=false', async () => {
    const razorpayClientStub = {
      subscriptions: { cancel: jest.fn().mockResolvedValue({}) },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    await adapter.cancelSubscription('sub_123', false);

    expect(razorpayClientStub.subscriptions.cancel).toHaveBeenCalledWith('sub_123', false);
  });

  it('cancelSubscription is idempotent: a second call against an already-canceled subscription does not throw', async () => {
    const razorpayClientStub = {
      subscriptions: {
        cancel: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockRejectedValueOnce({
            error: { description: 'Subscription has already been cancelled' },
          }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    await adapter.cancelSubscription('sub_123', false);
    await expect(adapter.cancelSubscription('sub_123', false)).resolves.toBeUndefined();
  });

  it('cancelSubscription re-throws an unrelated Razorpay error rather than swallowing it', async () => {
    const razorpayClientStub = {
      subscriptions: {
        cancel: jest.fn().mockRejectedValue({ error: { description: 'Invalid subscription id' } }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);

    await expect(adapter.cancelSubscription('sub_bad', false)).rejects.toBeTruthy();
  });

  it('changePlan upgrade: schedule_change_at "now" and an immediate effectiveAt (BILLING_FDD §5 2026-09-14 revision note)', async () => {
    const razorpayClientStub = {
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_2' }) },
      subscriptions: {
        // Razorpay's own response to a `schedule_change_at: 'now'` update still carries the
        // *old* cycle's `current_end` (the immediate charge doesn't reset the billing cycle) —
        // included here to prove effectiveAt is derived from "now", not from this field.
        update: jest.fn().mockResolvedValue({ current_end: 1700100000 }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);
    const currentPlan = { ...plan, key: 'FREE' as const, priceAmount: '0.00' };
    const newPlan = { ...plan, key: 'ENTERPRISE' as const, priceAmount: '99.00' };

    const before = Date.now();
    const result = await adapter.changePlan('sub_123', currentPlan, newPlan);

    expect(result.effectiveAt).toBeInstanceOf(Date);
    expect(result.effectiveAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(razorpayClientStub.subscriptions.update).toHaveBeenCalledWith(
      'sub_123',
      expect.objectContaining({
        plan_id: 'plan_rzp_2',
        schedule_change_at: 'now',
      })
    );
  });

  it('changePlan downgrade: schedule_change_at "cycle_end" and returns the cycle-end effectiveAt (BILLING_FDD §5)', async () => {
    const currentEnd = 1700100000;
    const razorpayClientStub = {
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_2' }) },
      subscriptions: {
        update: jest.fn().mockResolvedValue({ current_end: currentEnd }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);
    const currentPlan = { ...plan, key: 'ENTERPRISE' as const, priceAmount: '99.00' };
    const newPlan = { ...plan, key: 'PRO' as const, priceAmount: '29.00' };

    const result = await adapter.changePlan('sub_123', currentPlan, newPlan);

    expect(result.effectiveAt).toEqual(new Date(currentEnd * 1000));
    expect(razorpayClientStub.subscriptions.update).toHaveBeenCalledWith(
      'sub_123',
      expect.objectContaining({
        plan_id: 'plan_rzp_2',
        schedule_change_at: 'cycle_end',
      })
    );
  });

  it('changePlan downgrade falls back to the current time if Razorpay returns no current_end', async () => {
    const razorpayClientStub = {
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_2' }) },
      subscriptions: {
        update: jest.fn().mockResolvedValue({ current_end: null }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);
    const currentPlan = { ...plan, key: 'ENTERPRISE' as const, priceAmount: '99.00' };
    const newPlan = { ...plan, key: 'PRO' as const, priceAmount: '29.00' };

    const before = Date.now();
    const result = await adapter.changePlan('sub_123', currentPlan, newPlan);

    expect(result.effectiveAt).toBeInstanceOf(Date);
    expect(result.effectiveAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('changePlan treats an equal price as a downgrade (schedule_change_at "cycle_end") — no proration reason to charge immediately when price is not increasing', async () => {
    const currentEnd = 1700100000;
    const razorpayClientStub = {
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_2' }) },
      subscriptions: {
        update: jest.fn().mockResolvedValue({ current_end: currentEnd }),
      },
    };
    const adapter = new RazorpayAdapter(makeConfig(), razorpayClientStub as any);
    const currentPlan = { ...plan, billingInterval: 'MONTHLY' as const, priceAmount: '29.00' };
    const newPlan = { ...plan, billingInterval: 'YEARLY' as const, priceAmount: '29.00' };

    const result = await adapter.changePlan('sub_123', currentPlan, newPlan);

    expect(result.effectiveAt).toEqual(new Date(currentEnd * 1000));
    expect(razorpayClientStub.subscriptions.update).toHaveBeenCalledWith(
      'sub_123',
      expect.objectContaining({ schedule_change_at: 'cycle_end' })
    );
  });

  it('verifyWebhookSignature returns true for a signature Razorpay accepts', () => {
    jest.spyOn(Razorpay, 'validateWebhookSignature').mockReturnValue(true);
    const adapter = new RazorpayAdapter(makeConfig(), {} as any);

    const result = adapter.verifyWebhookSignature(Buffer.from('{}'), {
      'x-razorpay-signature': 'sig_valid',
    });

    expect(result).toBe(true);
  });

  it('verifyWebhookSignature returns false (never throws) when Razorpay rejects the signature', () => {
    jest.spyOn(Razorpay, 'validateWebhookSignature').mockImplementation(() => {
      throw new Error('invalid signature');
    });
    const adapter = new RazorpayAdapter(makeConfig(), {} as any);

    const result = adapter.verifyWebhookSignature(Buffer.from('{}'), {
      'x-razorpay-signature': 'sig_bad',
    });

    expect(result).toBe(false);
  });

  describe('parseWebhookEvent maps every Razorpay event type to its normalized shape', () => {
    function bodyWithEvent(event: Record<string, unknown>): Buffer {
      return Buffer.from(JSON.stringify(event));
    }

    it('subscription.activated -> SUBSCRIPTION_CREATED', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'subscription.activated',
        payload: {
          subscription: {
            entity: {
              id: 'sub_1',
              customer_id: 'cust_1',
              status: 'active',
              current_start: 1700000000,
              current_end: 1700100000,
              notes: { companyId: 'company-1', planId: 'plan-1' },
            },
          },
        },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'SUBSCRIPTION_CREATED',
        providerEventId: 'sub_1:subscription.activated',
        providerSubscriptionId: 'sub_1',
        providerCustomerId: 'cust_1',
        status: 'active',
        currentPeriodStart: new Date(1700000000 * 1000),
        currentPeriodEnd: new Date(1700100000 * 1000),
        companyId: 'company-1',
      });
    });

    it('subscription.updated -> SUBSCRIPTION_UPDATED', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'subscription.updated',
        payload: {
          subscription: {
            entity: {
              id: 'sub_1',
              status: 'active',
              current_start: 1700000000,
              current_end: 1700100000,
              cancel_at_period_end: true,
            },
          },
        },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'SUBSCRIPTION_UPDATED',
        providerEventId: 'sub_1:subscription.updated',
        providerSubscriptionId: 'sub_1',
        status: 'active',
        currentPeriodStart: new Date(1700000000 * 1000),
        currentPeriodEnd: new Date(1700100000 * 1000),
        cancelAtPeriodEnd: true,
      });
    });

    it('subscription.cancelled -> SUBSCRIPTION_CANCELED', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'subscription.cancelled',
        payload: { subscription: { entity: { id: 'sub_1' } } },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'SUBSCRIPTION_CANCELED',
        providerEventId: 'sub_1:subscription.cancelled',
        providerSubscriptionId: 'sub_1',
      });
    });

    it('invoice.paid -> INVOICE_PAID', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'invoice.paid',
        payload: {
          invoice: {
            entity: {
              id: 'inv_1',
              subscription_id: 'sub_1',
              amount_paid: 2900,
              currency: 'USD',
              paid_at: 1700000000,
            },
          },
        },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'INVOICE_PAID',
        providerEventId: 'inv_1:invoice.paid',
        providerSubscriptionId: 'sub_1',
        providerInvoiceId: 'inv_1',
        amount: 29,
        currency: 'USD',
        paidAt: new Date(1700000000 * 1000),
      });
    });

    it('invoice.payment_failed -> INVOICE_PAYMENT_FAILED', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'invoice.payment_failed',
        payload: { invoice: { entity: { id: 'inv_1', subscription_id: 'sub_1' } } },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'INVOICE_PAYMENT_FAILED',
        providerEventId: 'inv_1:invoice.payment_failed',
        providerSubscriptionId: 'sub_1',
        providerInvoiceId: 'inv_1',
      });
    });

    it('subscription.pending -> TRIAL_WILL_END (best-effort mapping, no native Razorpay trial-end event)', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'subscription.pending',
        payload: {
          subscription: { entity: { id: 'sub_1', charge_at: 1700000000 } },
        },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'TRIAL_WILL_END',
        providerEventId: 'sub_1:subscription.pending',
        providerSubscriptionId: 'sub_1',
        trialEndsAt: new Date(1700000000 * 1000),
      });
    });

    it('token.confirmed -> PAYMENT_METHOD_UPDATED', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'token.confirmed',
        payload: { token: { entity: { id: 'token_1' } } },
      });

      const result = adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' });

      expect(result).toEqual({
        type: 'PAYMENT_METHOD_UPDATED',
        providerEventId: 'token_1:token.confirmed',
        providerCustomerId: '',
        providerPaymentMethodId: 'token_1',
      });
    });

    it('throws on an event type with no normalized mapping, rather than silently guessing one', () => {
      const adapter = new RazorpayAdapter(makeConfig(), {} as any);
      const body = bodyWithEvent({
        entity: 'event',
        event: 'payment.captured',
        payload: {},
      });

      expect(() => adapter.parseWebhookEvent(body, { 'x-razorpay-signature': 'sig' })).toThrow();
    });
  });
});
