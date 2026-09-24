import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import type { Company } from '@prisma/client';
import { StripeAdapter } from './providers/stripe/stripe.adapter';
import { RazorpayAdapter } from './providers/razorpay/razorpay.adapter';
import type { AdapterPlanInput, PaymentProviderAdapter } from './payment-provider.adapter';

/**
 * BILLING_FDD §12 — "One shared behavioral contract spec run against both `StripeAdapter` and
 * `RazorpayAdapter` proving they satisfy identical behavior — not just that each individually
 * 'works.'" `stripe.adapter.spec.ts`/`razorpay.adapter.spec.ts` already do the latter
 * (provider-specific mock shapes, one file per adapter); this file is the former: the exact same
 * assertion bodies run against both concrete adapters via `describe.each`, so a future change
 * that keeps one adapter's per-file spec green while silently breaking cross-provider parity
 * still fails here.
 *
 * Scope note: `changePlan`'s *timing* semantics are NOT identical by design (BILLING_FDD §5's
 * 2026-09-14 revision note) — Stripe always prorates immediately regardless of direction, while
 * Razorpay defers a downgrade to cycle-end. That divergence is intentional product behavior, not
 * a contract violation, and is covered by each adapter's own per-file spec, not asserted as
 * "identical" here. What IS asserted here as identical: the upgrade path (both immediate), the
 * return *shape* on every method, checkout-URL-missing handling, cancellation idempotency, and
 * webhook signature valid/invalid handling.
 */

interface AdapterHarness {
  name: string;
  buildAdapter: (stub: Record<string, unknown>) => PaymentProviderAdapter;
  /** Stub satisfying whichever methods `createCheckoutSession` calls on the underlying SDK client. */
  checkoutStub: (checkoutUrl: string | null) => Record<string, unknown>;
  /** Stub satisfying whichever methods `cancelSubscription` calls, for a fresh (non-canceled) subscription. */
  cancelStub: () => Record<string, unknown>;
  /** Stub whose cancel call rejects with THIS provider's own "already canceled" error shape. */
  alreadyCanceledCancelStub: () => Record<string, unknown>;
  /** Stub satisfying whichever methods an upgrade `changePlan` call needs. */
  upgradeChangePlanStub: () => Record<string, unknown>;
  /** Stub satisfying whichever methods a yearly-interval downgrade `changePlan` call needs. */
  yearlyDowngradeChangePlanStub: () => Record<string, unknown>;
  /** Configures `stub` (already built) so `verifyWebhookSignature` returns `valid`. */
  signatureHeaders: Record<string, string>;
  primeSignatureResult: (stub: Record<string, unknown>, valid: boolean) => void;
}

function makeCompany(): Company {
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
  } as Company;
}

const currentPlan: AdapterPlanInput = {
  id: 'plan-free',
  key: 'FREE',
  name: 'Free',
  priceAmount: '0.00',
  currency: 'usd',
  billingInterval: 'MONTHLY',
  trialDays: 0,
};

const upgradedPlan: AdapterPlanInput = {
  id: 'plan-pro',
  key: 'PRO',
  name: 'Pro',
  priceAmount: '49.00',
  currency: 'usd',
  billingInterval: 'MONTHLY',
  trialDays: 14,
};

// BILLING_FDD §14 (2026-09-24 revision, product decision C6) — "mid-year downgrade on a yearly
// billing interval" edge case. `currentYearlyPlan` (annual, higher price) -> `downgradedYearlyPlan`
// (annual, lower price) is a downgrade, but on a YEARLY interval — both adapters must apply it
// immediately (not deferred a full year away), unlike a plain monthly-interval downgrade.
const currentYearlyPlan: AdapterPlanInput = {
  id: 'plan-pro-yearly',
  key: 'PRO',
  name: 'Pro (Yearly)',
  priceAmount: '490.00',
  currency: 'usd',
  billingInterval: 'YEARLY',
  trialDays: 0,
};

const downgradedYearlyPlan: AdapterPlanInput = {
  id: 'plan-free-yearly',
  key: 'FREE',
  name: 'Free',
  priceAmount: '0.00',
  currency: 'usd',
  billingInterval: 'YEARLY',
  trialDays: 0,
};

const harnesses: AdapterHarness[] = [
  {
    name: 'StripeAdapter',
    buildAdapter: (stub) =>
      new StripeAdapter(
        {
          get: (key: string) =>
            ({
              STRIPE_SECRET_KEY: 'sk_test_123',
              STRIPE_WEBHOOK_SECRET: 'whsec_123',
              APP_BASE_URL: 'https://app.example.com',
            })[key],
        } as unknown as ConfigService,
        stub as any,
      ),
    checkoutStub: (checkoutUrl) => ({
      checkout: { sessions: { create: jest.fn().mockResolvedValue({ url: checkoutUrl }) } },
    }),
    cancelStub: () => ({
      subscriptions: { cancel: jest.fn().mockResolvedValue({}), update: jest.fn() },
    }),
    alreadyCanceledCancelStub: () => ({
      subscriptions: {
        cancel: jest.fn().mockRejectedValue(Object.assign(new Error('already canceled'), { code: 'resource_missing' })),
        update: jest.fn(),
      },
    }),
    upgradeChangePlanStub: () => ({
      subscriptions: {
        retrieve: jest.fn().mockResolvedValue({ items: { data: [{ id: 'si_1' }] } }),
        update: jest.fn().mockResolvedValue({}),
      },
      prices: { create: jest.fn().mockResolvedValue({ id: 'price_1' }) },
    }),
    // Stripe prorates every plan change immediately regardless of direction/interval
    // (`proration_behavior: 'always_invoice'`) — the same stub as the upgrade case.
    yearlyDowngradeChangePlanStub: () => ({
      subscriptions: {
        retrieve: jest.fn().mockResolvedValue({ items: { data: [{ id: 'si_1' }] } }),
        update: jest.fn().mockResolvedValue({}),
      },
      prices: { create: jest.fn().mockResolvedValue({ id: 'price_1' }) },
    }),
    signatureHeaders: { 'stripe-signature': 'sig' },
    primeSignatureResult: (stub, valid) => {
      const webhooks = (stub as any).webhooks ?? { constructEvent: jest.fn() };
      webhooks.constructEvent = valid
        ? jest.fn().mockReturnValue({ id: 'evt_1', type: 'customer.subscription.created', data: { object: {} } })
        : jest.fn(() => {
            throw new Error('invalid signature — payload was altered in transit');
          });
      (stub as any).webhooks = webhooks;
    },
  },
  {
    name: 'RazorpayAdapter',
    buildAdapter: (stub) =>
      new RazorpayAdapter(
        {
          get: (key: string) =>
            ({
              RAZORPAY_KEY_ID: 'rzp_test_123',
              RAZORPAY_KEY_SECRET: 'secret_123',
              RAZORPAY_WEBHOOK_SECRET: 'whsec_123',
            })[key],
        } as unknown as ConfigService,
        stub as any,
      ),
    checkoutStub: (checkoutUrl) => ({
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_1' }) },
      subscriptions: { create: jest.fn().mockResolvedValue({ short_url: checkoutUrl }) },
    }),
    cancelStub: () => ({
      subscriptions: { cancel: jest.fn().mockResolvedValue({}) },
    }),
    alreadyCanceledCancelStub: () => ({
      subscriptions: {
        cancel: jest.fn().mockRejectedValue({ error: { description: 'Subscription has already been cancelled' } }),
      },
    }),
    upgradeChangePlanStub: () => ({
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_2' }) },
      subscriptions: { update: jest.fn().mockResolvedValue({ current_end: 1700100000 }) },
    }),
    // BILLING_FDD §14's yearly-downgrade case: RazorpayAdapter must apply this `'now'`
    // (immediate), same as an upgrade — never deferred a full year to `cycle_end`.
    yearlyDowngradeChangePlanStub: () => ({
      plans: { create: jest.fn().mockResolvedValue({ id: 'plan_rzp_3' }) },
      subscriptions: { update: jest.fn().mockResolvedValue({ current_end: 1700100000 }) },
    }),
    signatureHeaders: { 'x-razorpay-signature': 'sig' },
    primeSignatureResult: (_stub, valid) => {
      jest.spyOn(Razorpay, 'validateWebhookSignature').mockImplementation(() => {
        if (valid) return true;
        throw new Error('invalid signature — payload was altered in transit');
      });
    },
  },
];

describe.each(harnesses)('PaymentProviderAdapter contract ($name) — BILLING_FDD §12', (harness) => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('createCheckoutSession returns { checkoutUrl: string } for a usable session', async () => {
    const adapter = harness.buildAdapter(harness.checkoutStub('https://checkout.example.com/session_abc'));

    const result = await adapter.createCheckoutSession(makeCompany(), currentPlan);

    expect(typeof result.checkoutUrl).toBe('string');
    expect(result.checkoutUrl.length).toBeGreaterThan(0);
  });

  it('createCheckoutSession throws (never returns a falsy URL) when the provider returns none', async () => {
    const adapter = harness.buildAdapter(harness.checkoutStub(null));

    await expect(adapter.createCheckoutSession(makeCompany(), currentPlan)).rejects.toThrow();
  });

  it('cancelSubscription resolves void for a live subscription', async () => {
    const adapter = harness.buildAdapter(harness.cancelStub());

    await expect(adapter.cancelSubscription('sub_123', false)).resolves.toBeUndefined();
  });

  it('cancelSubscription is idempotent: canceling an already-canceled subscription does not throw', async () => {
    const adapter = harness.buildAdapter(harness.alreadyCanceledCancelStub());

    await expect(adapter.cancelSubscription('sub_123', false)).resolves.toBeUndefined();
  });

  it('changePlan (upgrade) returns { effectiveAt: Date } effective immediately, identically across providers', async () => {
    const adapter = harness.buildAdapter(harness.upgradeChangePlanStub());

    const before = Date.now();
    const result = await adapter.changePlan('sub_123', currentPlan, upgradedPlan);

    expect(result.effectiveAt).toBeInstanceOf(Date);
    expect(result.effectiveAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('changePlan (yearly-interval downgrade) returns { effectiveAt: Date } effective immediately, identically across providers — BILLING_FDD §14, product decision C6', async () => {
    const adapter = harness.buildAdapter(harness.yearlyDowngradeChangePlanStub());

    const before = Date.now();
    const result = await adapter.changePlan('sub_123', currentYearlyPlan, downgradedYearlyPlan);

    expect(result.effectiveAt).toBeInstanceOf(Date);
    expect(result.effectiveAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('verifyWebhookSignature returns true (boolean, never throws) for a valid signature', () => {
    const stub = harness.checkoutStub('https://example.com');
    harness.primeSignatureResult(stub, true);
    const adapter = harness.buildAdapter(stub);

    const result = adapter.verifyWebhookSignature(Buffer.from('{}'), harness.signatureHeaders);

    expect(result).toBe(true);
  });

  it('verifyWebhookSignature returns false (boolean, never throws) for an altered/invalid signature', () => {
    const stub = harness.checkoutStub('https://example.com');
    harness.primeSignatureResult(stub, false);
    const adapter = harness.buildAdapter(stub);

    const result = adapter.verifyWebhookSignature(
      Buffer.from('{"altered":true}'),
      { ...harness.signatureHeaders, ...Object.fromEntries(Object.keys(harness.signatureHeaders).map((k) => [k, 'sig_altered'])) },
    );

    expect(result).toBe(false);
  });
});
