import type { Company } from '@prisma/client';

/**
 * BILLING_FDD §3/§4 — the subset of `Plan` fields an adapter needs to talk to a provider.
 * Deliberately not the full Prisma `Plan` model type: an adapter should never reach into
 * billing-internal fields (e.g. `featureKeys`) it has no business looking at.
 */
export interface AdapterPlanInput {
  id: string;
  key: string;
  name: string;
  priceAmount: string | number | { toString(): string };
  currency: string;
  billingInterval: 'MONTHLY' | 'YEARLY';
  trialDays: number;
}

/**
 * BILLING_FDD §5 — `BillingService` (and everything else in the `billing` module) depends only
 * on this interface; it never imports the Stripe or Razorpay SDK directly. Provider-specific
 * code lives entirely inside `StripeAdapter`/`RazorpayAdapter` (Phase B1) and each provider's
 * own webhook route.
 */
export interface PaymentProviderAdapter {
  createCustomer(company: Company): Promise<{ providerCustomerId: string }>;
  createCheckoutSession(company: Company, plan: AdapterPlanInput): Promise<{ checkoutUrl: string }>;
  cancelSubscription(providerSubscriptionId: string, atPeriodEnd: boolean): Promise<void>;
  /**
   * `currentPlan` is the subscription's plan *before* this call (BILLING_FDD §5's
   * 2026-09-14 revision note) — `RazorpayAdapter` needs it to decide upgrade vs. downgrade
   * (by `priceAmount`) since Razorpay, unlike Stripe, requires branching
   * `schedule_change_at` explicitly rather than always prorating immediately. `StripeAdapter`
   * ignores it: Stripe prorates every plan change immediately regardless of direction.
   */
  changePlan(
    providerSubscriptionId: string,
    currentPlan: AdapterPlanInput,
    newPlan: AdapterPlanInput
  ): Promise<{ effectiveAt: Date }>;
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string>): boolean;
  parseWebhookEvent(rawBody: Buffer, headers: Record<string, string>): NormalizedBillingEvent;
}

export interface NormalizedBillingEventBase {
  providerEventId: string;
}

export type NormalizedBillingEvent =
  | (NormalizedBillingEventBase & {
      type: 'SUBSCRIPTION_CREATED';
      providerSubscriptionId: string;
      providerCustomerId: string;
      status: string;
      currentPeriodStart: Date;
      currentPeriodEnd: Date;
      // BILLING_FDD §6/§9 (Phase B2) — optional because a webhook has no companyId of its own
      // by construction; this is threaded through from the metadata/notes
      // `createCheckoutSession` (§5/§7) already stamps onto the provider-side subscription
      // object at creation time (`subscription_data.metadata` for Stripe, `notes` for
      // Razorpay — see each adapter). Every OTHER event type resolves companyId via the
      // already-persisted `Subscription.providerSubscriptionId`/`providerCustomerId` instead
      // (`BillingEventProcessor`'s bootstrap lookup) since by then that row exists — this is
      // the one event where it doesn't yet.
      companyId?: string;
    })
  | (NormalizedBillingEventBase & {
      type: 'SUBSCRIPTION_UPDATED';
      providerSubscriptionId: string;
      status: string;
      currentPeriodStart: Date;
      currentPeriodEnd: Date;
      cancelAtPeriodEnd: boolean;
    })
  | (NormalizedBillingEventBase & {
      type: 'SUBSCRIPTION_CANCELED';
      providerSubscriptionId: string;
    })
  | (NormalizedBillingEventBase & {
      type: 'INVOICE_PAID';
      providerSubscriptionId: string;
      providerInvoiceId: string;
      amount: number;
      currency: string;
      paidAt: Date;
      // BILLING_FDD §2/§14 (2026-09-24 revision, product decision C6) — normalized tax fields,
      // sourced from each provider's own native tax engine (§5's adapter precedent: absorb
      // provider-specific behavior inside the adapter, never in `BillingService`/the handler).
      // `undefined` on both means "no tax breakdown available for this invoice" (the provider's
      // tax engine wasn't invoked, or doesn't exist — see `RazorpayAdapter`'s doc comment for the
      // documented gap), never a synthesized 0 — a real $0 tax charge and "unknown" are different
      // states (FDD §1/§6's "one real value per record, never hidden").
      subtotalAmount?: number;
      taxAmount?: number;
    })
  | (NormalizedBillingEventBase & {
      type: 'INVOICE_PAYMENT_FAILED';
      providerSubscriptionId: string;
      providerInvoiceId: string;
    })
  | (NormalizedBillingEventBase & {
      type: 'TRIAL_WILL_END';
      providerSubscriptionId: string;
      trialEndsAt: Date;
    })
  | (NormalizedBillingEventBase & {
      type: 'PAYMENT_METHOD_UPDATED';
      providerCustomerId: string;
      providerPaymentMethodId: string;
    });

// Phase B0's single-provider DI token (`PAYMENT_PROVIDER_ADAPTER`, binding `StripeAdapter`
// directly) has been superseded by Phase B1's `PaymentProviderFactory`, which resolves the
// correct adapter per-company from `Company.paymentProvider` (BILLING_FDD §5) — there is no
// longer a single "active" adapter to bind a token to.
