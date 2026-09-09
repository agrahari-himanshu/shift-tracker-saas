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
  changePlan(
    providerSubscriptionId: string,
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

/**
 * DI token for whichever `PaymentProviderAdapter` is active. Phase B0 registers `StripeAdapter`
 * directly under this token (single-provider); Phase B1's `PaymentProviderFactory` resolves it
 * per-company instead (BILLING_FDD §5) — that resolution logic is explicitly out of scope here.
 */
export const PAYMENT_PROVIDER_ADAPTER = 'PAYMENT_PROVIDER_ADAPTER';
