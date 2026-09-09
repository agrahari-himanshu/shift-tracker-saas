import { Inject, Injectable, InternalServerErrorException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import type { Company } from '@prisma/client';
import {
  AdapterPlanInput,
  NormalizedBillingEvent,
  PaymentProviderAdapter,
} from './payment-provider.adapter';

/**
 * Loosely-typed shape of the `data.object` payload inside a Stripe webhook `Event` — every
 * field a Stripe object of any of the types this adapter maps to might carry. Deliberately not
 * `any`/a full `Stripe.*` union: each `case` below only ever reads the handful of fields that
 * event type actually has.
 */
interface StripeWebhookObjectShape {
  id: string;
  customer?: string;
  status?: string;
  current_period_start?: number;
  current_period_end?: number;
  cancel_at_period_end?: boolean;
  subscription?: string;
  amount_paid?: number;
  currency?: string;
  status_transitions?: { paid_at: number };
  trial_end?: number;
}

/**
 * BILLING_FDD §5/§9/§11, §12 — Stripe-backed `PaymentProviderAdapter` (Phase B0). All
 * Stripe-specific shapes are translated at this boundary; nothing outside this file (and its
 * test) ever imports the `stripe` package or reasons about a raw `Stripe.Event`.
 *
 * `stripeClient` is injectable directly (rather than always constructed from `STRIPE_SECRET_KEY`
 * internally) so the contract test suite (`stripe.adapter.spec.ts`) can substitute a mock Stripe
 * SDK and never make a real network call to Stripe, matching this module's testing strategy
 * (BILLING_FDD §12).
 */
@Injectable()
export class StripeAdapter implements PaymentProviderAdapter {
  private readonly stripe: Stripe;
  private readonly webhookSigningSecret: string;

  constructor(
    private readonly config: ConfigService,
    @Optional() @Inject('STRIPE_CLIENT') stripeClient?: Stripe
  ) {
    const secretKey = this.config.get<string>('STRIPE_SECRET_KEY');
    if (!stripeClient && !secretKey) {
      throw new InternalServerErrorException('STRIPE_SECRET_KEY is not configured.');
    }
    this.stripe =
      stripeClient ?? new Stripe(secretKey as string, { apiVersion: '2026-08-26.dahlia' });
    this.webhookSigningSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET') ?? '';
  }

  async createCustomer(company: Company): Promise<{ providerCustomerId: string }> {
    const customer = await this.stripe.customers.create({
      name: company.name,
      metadata: { companyId: company.id },
    });
    return { providerCustomerId: customer.id };
  }

  async createCheckoutSession(
    company: Company,
    plan: AdapterPlanInput
  ): Promise<{ checkoutUrl: string }> {
    const baseUrl = this.config.get<string>('APP_BASE_URL', 'https://app.example.com');
    const unitAmount = Math.round(Number(plan.priceAmount) * 100);

    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      success_url: `${baseUrl}/billing/checkout-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/billing/checkout-canceled`,
      // Line item price built inline (`price_data`) from the `Plan` row rather than a
      // pre-created Stripe Price object — the `Plan` schema (BILLING_FDD §3) has no field for
      // a stored provider price id, so this is the design that avoids needing one.
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: plan.currency,
            unit_amount: unitAmount,
            recurring: {
              interval: plan.billingInterval === 'YEARLY' ? 'year' : 'month',
            },
            product_data: { name: plan.name },
          },
        },
      ],
      subscription_data: plan.trialDays > 0 ? { trial_period_days: plan.trialDays } : undefined,
      metadata: { companyId: company.id, planId: plan.id },
    });

    if (!session.url) {
      throw new InternalServerErrorException('Stripe did not return a checkout URL.');
    }
    return { checkoutUrl: session.url };
  }

  async cancelSubscription(providerSubscriptionId: string, atPeriodEnd: boolean): Promise<void> {
    try {
      if (atPeriodEnd) {
        await this.stripe.subscriptions.update(providerSubscriptionId, {
          cancel_at_period_end: true,
        });
      } else {
        await this.stripe.subscriptions.cancel(providerSubscriptionId);
      }
    } catch (err) {
      // Idempotent per BILLING_FDD §12: canceling an already-canceled subscription must not
      // surface as an error to the caller (a retried request, or two callers racing).
      if ((err as { code?: string }).code === 'resource_missing') return;
      throw err;
    }
  }

  async changePlan(
    providerSubscriptionId: string,
    newPlan: AdapterPlanInput
  ): Promise<{ effectiveAt: Date }> {
    const subscription = await this.stripe.subscriptions.retrieve(providerSubscriptionId);
    const itemId = subscription.items.data[0]?.id;
    const unitAmount = Math.round(Number(newPlan.priceAmount) * 100);

    // Subscription-item updates (unlike Checkout Session line items) don't accept an inline
    // `product_data` on `price_data` — a `Price` object has to exist first. Created fresh per
    // change rather than cached/reused: correctness over Stripe-object hygiene for Phase B0.
    const price = await this.stripe.prices.create({
      currency: newPlan.currency,
      unit_amount: unitAmount,
      recurring: {
        interval: newPlan.billingInterval === 'YEARLY' ? 'year' : 'month',
      },
      product_data: { name: newPlan.name },
    });

    await this.stripe.subscriptions.update(providerSubscriptionId, {
      items: [{ id: itemId, price: price.id }],
      // Stripe prorates immediate upgrades automatically (BILLING_FDD §5) — `BillingService`
      // only ever reads the normalized `effectiveAt` this method returns, never Stripe's own
      // proration math.
      proration_behavior: 'always_invoice',
    });

    return { effectiveAt: new Date() };
  }

  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string>): boolean {
    try {
      this.stripe.webhooks.constructEvent(
        rawBody,
        headers['stripe-signature'],
        this.webhookSigningSecret
      );
      return true;
    } catch {
      return false;
    }
  }

  parseWebhookEvent(rawBody: Buffer, headers: Record<string, string>): NormalizedBillingEvent {
    const event = this.stripe.webhooks.constructEvent(
      rawBody,
      headers['stripe-signature'],
      this.webhookSigningSecret
    ) as unknown as {
      id: string;
      type: string;
      data: { object: StripeWebhookObjectShape };
    };

    const obj = event.data.object;

    switch (event.type) {
      case 'customer.subscription.created':
        return {
          type: 'SUBSCRIPTION_CREATED',
          providerEventId: event.id,
          providerSubscriptionId: obj.id,
          // Non-null assertions below: each field is always present on the Stripe object for
          // this specific event type (per Stripe's API docs), even though `StripeWebhookObjectShape`
          // declares it optional since it's shared across several different event shapes.
          providerCustomerId: obj.customer!,
          status: obj.status!,
          currentPeriodStart: new Date(obj.current_period_start! * 1000),
          currentPeriodEnd: new Date(obj.current_period_end! * 1000),
        };
      case 'customer.subscription.updated':
        return {
          type: 'SUBSCRIPTION_UPDATED',
          providerEventId: event.id,
          providerSubscriptionId: obj.id,
          status: obj.status!,
          currentPeriodStart: new Date(obj.current_period_start! * 1000),
          currentPeriodEnd: new Date(obj.current_period_end! * 1000),
          cancelAtPeriodEnd: Boolean(obj.cancel_at_period_end),
        };
      case 'customer.subscription.deleted':
        return {
          type: 'SUBSCRIPTION_CANCELED',
          providerEventId: event.id,
          providerSubscriptionId: obj.id,
        };
      case 'invoice.paid':
        return {
          type: 'INVOICE_PAID',
          providerEventId: event.id,
          providerSubscriptionId: obj.subscription!,
          providerInvoiceId: obj.id,
          amount: obj.amount_paid! / 100,
          currency: obj.currency!,
          paidAt: new Date(obj.status_transitions!.paid_at * 1000),
        };
      case 'invoice.payment_failed':
        return {
          type: 'INVOICE_PAYMENT_FAILED',
          providerEventId: event.id,
          providerSubscriptionId: obj.subscription!,
          providerInvoiceId: obj.id,
        };
      case 'customer.subscription.trial_will_end':
        return {
          type: 'TRIAL_WILL_END',
          providerEventId: event.id,
          providerSubscriptionId: obj.id,
          trialEndsAt: new Date(obj.trial_end! * 1000),
        };
      case 'payment_method.attached':
        return {
          type: 'PAYMENT_METHOD_UPDATED',
          providerEventId: event.id,
          providerCustomerId: obj.customer!,
          providerPaymentMethodId: obj.id,
        };
      default:
        throw new Error(`No NormalizedBillingEvent mapping for Stripe event type "${event.type}".`);
    }
  }
}
