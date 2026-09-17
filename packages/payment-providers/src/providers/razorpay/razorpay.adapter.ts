import { Inject, Injectable, InternalServerErrorException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import type { Company } from '@prisma/client';
import {
  AdapterPlanInput,
  NormalizedBillingEvent,
  PaymentProviderAdapter,
} from '../../payment-provider.adapter';

/**
 * Loosely-typed shape of the Razorpay webhook payload this adapter maps from. Deliberately not
 * the full `razorpay` SDK type surface (which models request bodies, not webhook payloads) —
 * each `case` below only ever reads the handful of fields that event carries.
 *
 * NOTE: exact Razorpay event-name/payload-shape verification against a real sandbox delivery
 * is Phase B2 work (the webhook HTTP route + processing pipeline is explicitly out of scope for
 * this adapter, BILLING_FDD §13). The mappings below are Razorpay's documented subscription/
 * invoice/token webhook events, but — like BILLING_FDD §14's tax-computation-depth item — should
 * be re-verified against a real webhook delivery before Phase B2 relies on them in production.
 */
interface RazorpayWebhookPayload {
  entity: 'event';
  event: string;
  payload: {
    subscription?: { entity: RazorpaySubscriptionEntity };
    invoice?: { entity: RazorpayInvoiceEntity };
    payment?: { entity: { id: string } };
    token?: { entity: { id: string } };
  };
}

interface RazorpaySubscriptionEntity {
  id: string;
  customer_id?: string | null;
  status?: string;
  current_start?: number | null;
  current_end?: number | null;
  cancel_at_period_end?: boolean;
  charge_at?: number;
  // Phase B2 — the `notes` passed to `subscriptions.create` (below) are echoed back verbatim
  // on the subscription entity, including in webhook payloads. This is where `companyId`
  // comes from on `subscription.activated` (SUBSCRIPTION_CREATED) — see that mapping's comment.
  notes?: Record<string, string>;
}

interface RazorpayInvoiceEntity {
  id: string;
  subscription_id?: string | null;
  amount_paid?: number;
  currency?: string;
  paid_at?: number | null;
}

/**
 * BILLING_FDD §5/§9/§11/§12 (Phase B1) — Razorpay-backed `PaymentProviderAdapter`. Mirrors
 * `StripeAdapter`'s structure exactly so both satisfy `PaymentProviderAdapter` identically
 * (proven by the shared contract test shapes in `razorpay.adapter.spec.ts`/`stripe.adapter.spec.ts`).
 * All Razorpay-specific shapes are translated at this boundary; nothing outside this file (and
 * its test) ever imports the `razorpay` package or reasons about a raw Razorpay webhook payload.
 *
 * `razorpayClient` is injectable directly (rather than always constructed from
 * `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` internally) so the contract test suite can substitute
 * a mock Razorpay SDK and never make a real network call, matching `StripeAdapter`'s testing
 * pattern (BILLING_FDD §12).
 */
@Injectable()
export class RazorpayAdapter implements PaymentProviderAdapter {
  private readonly razorpay: Razorpay;
  private readonly webhookSecret: string;

  constructor(
    private readonly config: ConfigService,
    @Optional() @Inject('RAZORPAY_CLIENT') razorpayClient?: Razorpay
  ) {
    const keyId = this.config.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (!razorpayClient && (!keyId || !keySecret)) {
      throw new InternalServerErrorException(
        'RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET are not configured.'
      );
    }
    this.razorpay =
      razorpayClient ?? new Razorpay({ key_id: keyId as string, key_secret: keySecret as string });
    this.webhookSecret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET') ?? '';
  }

  async createCustomer(company: Company): Promise<{ providerCustomerId: string }> {
    const customer = await this.razorpay.customers.create({
      name: company.name,
      notes: { companyId: company.id },
    });
    return { providerCustomerId: customer.id };
  }

  async createCheckoutSession(
    company: Company,
    plan: AdapterPlanInput
  ): Promise<{ checkoutUrl: string }> {
    // Razorpay has no Stripe-style inline `price_data` on a subscription create call — a `Plan`
    // object has to exist on Razorpay's side first (same constraint `changePlan` below deals
    // with). Created fresh per checkout rather than cached/reused, matching `StripeAdapter`'s
    // own "correctness over provider-object hygiene for this phase" precedent.
    const rzpPlan = await this.createRazorpayPlan(plan);

    // Razorpay's hosted-checkout equivalent (BILLING_FDD §10) for a Subscription is the
    // `short_url` returned when creating the Subscription itself — there is no separate
    // "Checkout Session" object the way Stripe has one.
    const subscription = await this.razorpay.subscriptions.create({
      plan_id: rzpPlan.id,
      total_count: plan.billingInterval === 'YEARLY' ? 5 : 60,
      customer_notify: true,
      notes: { companyId: company.id, planId: plan.id },
    });

    if (!subscription.short_url) {
      throw new InternalServerErrorException('Razorpay did not return a checkout URL.');
    }
    return { checkoutUrl: subscription.short_url };
  }

  async cancelSubscription(providerSubscriptionId: string, atPeriodEnd: boolean): Promise<void> {
    try {
      await this.razorpay.subscriptions.cancel(providerSubscriptionId, atPeriodEnd);
    } catch (err) {
      // Idempotent per BILLING_FDD §12, matching `StripeAdapter.cancelSubscription`: canceling an
      // already-canceled/completed subscription must not surface as an error to the caller (a
      // retried request, or two callers racing).
      const description = (err as { error?: { description?: string } })?.error?.description ?? '';
      if (/cancel|complet|expire/i.test(description)) return;
      throw err;
    }
  }

  async changePlan(
    providerSubscriptionId: string,
    currentPlan: AdapterPlanInput,
    newPlan: AdapterPlanInput
  ): Promise<{ effectiveAt: Date }> {
    const rzpPlan = await this.createRazorpayPlan(newPlan);

    // BILLING_FDD §5's 2026-09-14 revision note — Razorpay's `schedule_change_at` genuinely
    // supports both `'now'` (immediate, prorated charge/refund — Razorpay's own default) and
    // `'cycle_end'` (deferred to period end). An upgrade must behave like `StripeAdapter`'s
    // always-immediate proration (a company actively paying more should get the entitlement
    // now, not at the next cycle); a downgrade keeps the existing deferred-to-period-end
    // behavior. Direction is determined by comparing `priceAmount` against the subscription's
    // plan *before* this call — an equal price (e.g. a billing-interval-only change) is treated
    // as a downgrade: there's no proration reason to charge immediately when the price isn't
    // increasing.
    const isUpgrade = Number(newPlan.priceAmount) > Number(currentPlan.priceAmount);
    const scheduleChangeAt: 'now' | 'cycle_end' = isUpgrade ? 'now' : 'cycle_end';

    const updated = await this.razorpay.subscriptions.update(providerSubscriptionId, {
      plan_id: rzpPlan.id,
      schedule_change_at: scheduleChangeAt,
    });

    if (isUpgrade) {
      return { effectiveAt: new Date() };
    }
    const effectiveAt = updated.current_end
      ? new Date(updated.current_end * 1000)
      : new Date();
    return { effectiveAt };
  }

  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string>): boolean {
    try {
      return Razorpay.validateWebhookSignature(
        rawBody.toString(),
        headers['x-razorpay-signature'],
        this.webhookSecret
      );
    } catch {
      return false;
    }
  }

  parseWebhookEvent(rawBody: Buffer, _headers: Record<string, string>): NormalizedBillingEvent {
    const event = JSON.parse(rawBody.toString()) as RazorpayWebhookPayload & { id?: string };
    // Razorpay webhook payloads don't carry a top-level dedicated event id the way Stripe's
    // `Event.id` does; the nested entity id is the closest stable per-delivery identifier and is
    // used here as `providerEventId` for the `(provider, providerEventId)` idempotency guard
    // (BILLING_FDD §4/§6). Re-verify against real webhook deliveries in Phase B2.
    switch (event.event) {
      case 'subscription.activated': {
        const sub = this.requireEntity(event.payload.subscription?.entity, event.event);
        return {
          type: 'SUBSCRIPTION_CREATED',
          providerEventId: `${sub.id}:${event.event}`,
          providerSubscriptionId: sub.id,
          providerCustomerId: sub.customer_id ?? '',
          status: sub.status ?? '',
          currentPeriodStart: new Date((sub.current_start ?? 0) * 1000),
          currentPeriodEnd: new Date((sub.current_end ?? 0) * 1000),
          // Present only when `createCheckoutSession`'s `notes` made it onto this entity (see
          // `RazorpaySubscriptionEntity.notes`'s doc comment) — absent for a subscription
          // created some other way, which `BillingEventProcessor` treats as "cannot resolve
          // company" rather than guessing.
          companyId: sub.notes?.companyId,
        };
      }
      case 'subscription.updated': {
        const sub = this.requireEntity(event.payload.subscription?.entity, event.event);
        return {
          type: 'SUBSCRIPTION_UPDATED',
          providerEventId: `${sub.id}:${event.event}`,
          providerSubscriptionId: sub.id,
          status: sub.status ?? '',
          currentPeriodStart: new Date((sub.current_start ?? 0) * 1000),
          currentPeriodEnd: new Date((sub.current_end ?? 0) * 1000),
          cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
        };
      }
      case 'subscription.cancelled': {
        const sub = this.requireEntity(event.payload.subscription?.entity, event.event);
        return {
          type: 'SUBSCRIPTION_CANCELED',
          providerEventId: `${sub.id}:${event.event}`,
          providerSubscriptionId: sub.id,
        };
      }
      case 'invoice.paid': {
        const invoice = this.requireInvoice(event.payload.invoice?.entity, event.event);
        return {
          type: 'INVOICE_PAID',
          providerEventId: `${invoice.id}:${event.event}`,
          providerSubscriptionId: invoice.subscription_id ?? '',
          providerInvoiceId: invoice.id,
          amount: (invoice.amount_paid ?? 0) / 100,
          currency: invoice.currency ?? '',
          paidAt: new Date((invoice.paid_at ?? 0) * 1000),
        };
      }
      case 'invoice.payment_failed': {
        const invoice = this.requireInvoice(event.payload.invoice?.entity, event.event);
        return {
          type: 'INVOICE_PAYMENT_FAILED',
          providerEventId: `${invoice.id}:${event.event}`,
          providerSubscriptionId: invoice.subscription_id ?? '',
          providerInvoiceId: invoice.id,
        };
      }
      // Razorpay has no direct "trial will end" webhook (it has no built-in trial concept the
      // way Stripe does) — `subscription.pending` (fired ahead of a scheduled charge attempt) is
      // the closest documented signal and is used here as a best-effort mapping, flagged for
      // re-verification in Phase B2 per this file's top-level note.
      case 'subscription.pending': {
        const sub = this.requireEntity(event.payload.subscription?.entity, event.event);
        return {
          type: 'TRIAL_WILL_END',
          providerEventId: `${sub.id}:${event.event}`,
          providerSubscriptionId: sub.id,
          trialEndsAt: new Date((sub.charge_at ?? 0) * 1000),
        };
      }
      case 'token.confirmed': {
        const token = event.payload.token?.entity;
        if (!token) {
          throw new Error(`Razorpay webhook "${event.event}" missing payload.token.entity.`);
        }
        return {
          type: 'PAYMENT_METHOD_UPDATED',
          providerEventId: `${token.id}:${event.event}`,
          providerCustomerId: '',
          providerPaymentMethodId: token.id,
        };
      }
      default:
        throw new Error(`No NormalizedBillingEvent mapping for Razorpay event type "${event.event}".`);
    }
  }

  private requireEntity(
    entity: RazorpaySubscriptionEntity | undefined,
    eventType: string
  ): RazorpaySubscriptionEntity {
    if (!entity) {
      throw new Error(`Razorpay webhook "${eventType}" missing payload.subscription.entity.`);
    }
    return entity;
  }

  private requireInvoice(
    entity: RazorpayInvoiceEntity | undefined,
    eventType: string
  ): RazorpayInvoiceEntity {
    if (!entity) {
      throw new Error(`Razorpay webhook "${eventType}" missing payload.invoice.entity.`);
    }
    return entity;
  }

  private async createRazorpayPlan(plan: AdapterPlanInput) {
    const amount = Math.round(Number(plan.priceAmount) * 100);
    return this.razorpay.plans.create({
      period: plan.billingInterval === 'YEARLY' ? 'yearly' : 'monthly',
      interval: 1,
      item: {
        name: plan.name,
        amount,
        currency: plan.currency.toUpperCase(),
      },
    });
  }
}
