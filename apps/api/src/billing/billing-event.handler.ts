import { Injectable } from '@nestjs/common';
import { Prisma, PaymentProvider, Subscription, SubscriptionStatus } from '@prisma/client';
import { BillingEventHandlers } from '@shift-tracker/queue';
import { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../common/prisma/prisma.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { bootstrapLookup } from '../common/prisma/bootstrap-lookup';
import { RedisService, FeatureFlagCacheService } from '@shift-tracker/cache';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { NormalizedBillingEvent } from '@shift-tracker/payment-providers';

/** BILLING_FDD §7's four-value vocabulary is fixed; each provider's own, finer-grained status
 * strings have to collapse onto it. Documented default mapping (not TDD/FDD-fixed) — flagged in
 * the final report for qa/product-owner re-verification against real webhook deliveries, same
 * posture as `RazorpayAdapter`'s own admitted-uncertainty note on its webhook payload shapes. */
function mapProviderStatus(provider: PaymentProvider, rawStatus: string): SubscriptionStatus {
  const status = rawStatus.toLowerCase();
  if (provider === 'STRIPE') {
    switch (status) {
      case 'trialing':
        return SubscriptionStatus.TRIALING;
      case 'active':
        return SubscriptionStatus.ACTIVE;
      case 'past_due':
      case 'unpaid':
      case 'incomplete':
      case 'paused':
        return SubscriptionStatus.PAST_DUE;
      case 'canceled':
      case 'incomplete_expired':
        return SubscriptionStatus.CANCELED;
      default:
        return SubscriptionStatus.PAST_DUE;
    }
  }
  // RAZORPAY
  switch (status) {
    case 'created':
    case 'authenticated':
      return SubscriptionStatus.TRIALING;
    case 'active':
      return SubscriptionStatus.ACTIVE;
    case 'pending':
    case 'halted':
      return SubscriptionStatus.PAST_DUE;
    case 'cancelled':
    case 'completed':
    case 'expired':
      return SubscriptionStatus.CANCELED;
    default:
      return SubscriptionStatus.PAST_DUE;
  }
}

/** `Omit` applied directly to a discriminated union collapses it (a well-known TS gotcha) —
 * this distributes over each union member first, so `StoredNormalizedEvent` below stays a
 * discriminated union `switch (event.type)` can still narrow on. */
type DistributiveOmit<T, K extends keyof never | string | number | symbol> = T extends unknown
  ? Omit<T, K & keyof T>
  : never;

/** Parsed shape of what `BillingWebhooksController` stores as `BillingEvent.payloadRaw` — the
 * normalized event, JSON round-tripped (Dates become ISO strings on the way through Postgres'
 * `Json` column, so every Date-typed field below is read back as a string and re-hydrated). */
type StoredNormalizedEvent = DistributiveOmit<
  NormalizedBillingEvent,
  'currentPeriodStart' | 'currentPeriodEnd' | 'paidAt' | 'trialEndsAt'
> & {
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  paidAt?: string;
  trialEndsAt?: string;
};

const BOOTSTRAP_SESSION_VAR = 'app.bootstrap_subscription_lookup_value';
/** BILLING_FDD §7/§8's live-subscription vocabulary — same set `BillingPlanContextResolver`/
 * `BillingService` already key off of. */
const LIVE_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  SubscriptionStatus.TRIALING,
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.PAST_DUE,
];

/**
 * Business-logic implementation of `BillingEventHandlers`, injected into `BillingEventProcessor`
 * (from `@shift-tracker/queue`) via `BILLING_EVENT_HANDLERS` in `BillingModule`.
 *
 * Company resolution (the piece BILLING_FDD doesn't spell out at the webhook-payload level):
 *  - `SUBSCRIPTION_CREATED` carries `companyId` directly (threaded through via
 *    `createCheckoutSession`'s metadata/notes, since no `Subscription` row with a matching
 *    provider id exists yet at that point — see `payment-provider.adapter.ts`'s doc comment).
 *  - Every other event type resolves `companyId` via the already-persisted
 *    `Subscription.providerSubscriptionId`/`providerCustomerId` using the same "discover my own
 *    tenant" bootstrap-lookup pattern TDD §4.2's 2026-09-08 revision note already established
 *    for Invite/DeviceEnrollmentCode/Device (`bootstrapLookup()`, `subscription_bootstrap_lookup`
 *    RLS policy) — not a new mechanism, a fourth instance of an existing one.
 *
 * `processEvent`/`runTrialExpiryScan` are exposed as public methods so tests can invoke them
 * directly and deterministically, same reasoning as `AbandonedShiftHandler`.
 */
@Injectable()
export class BillingEventHandler implements BillingEventHandlers {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly featureFlagCache: FeatureFlagCacheService,
    private readonly notifications: NotificationsService,
    private readonly auditLogService: AuditLogService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('BillingEventHandler');
  }

  /**
   * Resolves which company this webhook belongs to, then dispatches on the normalized event's
   * `type`. A no-op (leaves `BillingEvent.processedAt` null, logs, returns) whenever company
   * resolution genuinely fails — never guesses, per TDD §4.1's fail-closed precedent.
   */
  async processEvent(billingEventId: string): Promise<void> {
    // `BillingEvent` is deliberately NOT in `TENANT_SCOPED_MODELS` (see that set's doc comment)
    // — reading it needs no tenant context at all.
    const billingEvent = await this.prisma.billingEvent.findUnique({ where: { id: billingEventId } });
    if (!billingEvent || billingEvent.processedAt) return;

    const event = billingEvent.payloadRaw as unknown as StoredNormalizedEvent;

    switch (event.type) {
      case 'SUBSCRIPTION_CREATED':
        await this.handleSubscriptionCreated(billingEvent.id, billingEvent.provider, billingEvent.providerEventId, event);
        return;
      case 'SUBSCRIPTION_UPDATED':
        await this.withResolvedSubscription(billingEvent.id, event.providerSubscriptionId!, async (subscription) => {
          const newStatus = mapProviderStatus(billingEvent.provider, event.status!);
          await this.updateSubscriptionStatusAudited(
            subscription,
            {
              status: newStatus,
              currentPeriodStart: new Date(event.currentPeriodStart!),
              currentPeriodEnd: new Date(event.currentPeriodEnd!),
              cancelAtPeriodEnd: Boolean(event.cancelAtPeriodEnd),
            },
            newStatus,
            billingEvent.provider,
            billingEvent.providerEventId,
          );
          await this.invalidateFeatureFlagCache(subscription.companyId);
        });
        return;
      case 'SUBSCRIPTION_CANCELED':
        await this.withResolvedSubscription(billingEvent.id, event.providerSubscriptionId!, async (subscription) => {
          // BILLING_FDD §8 — the FREE-tier degrade itself needs no extra code here beyond
          // persisting CANCELED: `BillingPlanContextResolver.getActivePlanContext` only
          // matches `Subscription` rows in `LIVE_SUBSCRIPTION_STATUSES`, so a CANCELED row
          // simply stops matching and `FeatureFlagService` falls through to FREE's
          // `featureKeys` on its next (post-cache-invalidation) read. No `Restaurant`/`Staff`/
          // `Shift`/`TimeLog` row is touched.
          await this.updateSubscriptionStatusAudited(
            subscription,
            { status: SubscriptionStatus.CANCELED },
            SubscriptionStatus.CANCELED,
            billingEvent.provider,
            billingEvent.providerEventId,
          );
          await this.invalidateFeatureFlagCache(subscription.companyId);
        });
        return;
      case 'INVOICE_PAID':
        await this.withResolvedSubscription(billingEvent.id, event.providerSubscriptionId!, async (subscription) => {
          const { companyId, id: subscriptionId } = subscription;
          const paidAt = new Date(event.paidAt!);
          await this.prisma.invoice.upsert({
            where: { provider_providerInvoiceId: { provider: billingEvent.provider, providerInvoiceId: event.providerInvoiceId! } },
            create: {
              subscriptionId,
              companyId,
              provider: billingEvent.provider,
              providerInvoiceId: event.providerInvoiceId!,
              amount: new Prisma.Decimal(event.amount!),
              currency: event.currency!,
              // BILLING_FDD §2/§14 (2026-09-24, product decision C6) — normalized tax fields,
              // stored verbatim (null, not 0, when the adapter didn't provide one — see
              // `NormalizedBillingEvent`'s `INVOICE_PAID` doc comment).
              subtotalAmount: event.subtotalAmount != null ? new Prisma.Decimal(event.subtotalAmount) : null,
              taxAmount: event.taxAmount != null ? new Prisma.Decimal(event.taxAmount) : null,
              status: 'PAID',
              // BILLING_FDD §4's Invoice model has no separate "invoice created" webhook event
              // in our 7-member NormalizedBillingEvent union to source a real `issuedAt` from —
              // `paidAt` is used for both on this path (documented assumption, not a synthesized
              // distinct value: for a paid invoice the two are the same real event in practice).
              issuedAt: paidAt,
              paidAt,
            },
            update: {
              status: 'PAID',
              paidAt,
              subtotalAmount: event.subtotalAmount != null ? new Prisma.Decimal(event.subtotalAmount) : undefined,
              taxAmount: event.taxAmount != null ? new Prisma.Decimal(event.taxAmount) : undefined,
            },
          });
        });
        return;
      case 'INVOICE_PAYMENT_FAILED':
        await this.withResolvedSubscription(billingEvent.id, event.providerSubscriptionId!, async (subscription) => {
          const { companyId } = subscription;
          // BILLING_FDD §14/§8 — this normalized event carries no `amount`/`currency` (unlike
          // INVOICE_PAID), so a *new* Invoice row can't be created here without synthesizing a
          // required field. Only an already-existing row (from a prior INVOICE_PAID/created
          // event for the same providerInvoiceId) gets marked FAILED; if none exists, this is
          // logged and left as a flagged gap rather than guessed at (see final report).
          const updated = await this.prisma.invoice.updateMany({
            where: { provider: billingEvent.provider, providerInvoiceId: event.providerInvoiceId! },
            data: { status: 'FAILED' },
          });
          if (updated.count === 0) {
            this.logger.warn(
              { provider: billingEvent.provider, providerInvoiceId: event.providerInvoiceId },
              'INVOICE_PAYMENT_FAILED: no existing Invoice row to mark FAILED (amount/currency not present on this event; not synthesizing one)',
            );
          }
          // BILLING_FDD §8 explicitly rules out layering our own grace period/retry-count on
          // top of the provider's own dunning schedule — this handler does NOT transition
          // `Subscription.status` itself. The eventual FREE-tier degrade is driven entirely by
          // the provider's own subsequent SUBSCRIPTION_UPDATED (-> PAST_DUE) / SUBSCRIPTION_
          // CANCELED webhook once ITS dunning/retry schedule exhausts (§8's "no additional
          // grace period" line) — this handler's job is narrower: mark the failure, notify.
          const company = await this.prisma.company.findUnique({ where: { id: companyId } });
          const owner = company ? await this.prisma.user.findUnique({ where: { id: company.ownerUserId } }) : null;
          if (owner && company) {
            await this.notifications.send('invoice-payment-failed', owner.email, { companyName: company.name });
          }
        });
        return;
      case 'TRIAL_WILL_END':
        await this.withResolvedSubscription(billingEvent.id, event.providerSubscriptionId!, async (subscription) => {
          const company = await this.prisma.company.findUnique({ where: { id: subscription.companyId } });
          const owner = company ? await this.prisma.user.findUnique({ where: { id: company.ownerUserId } }) : null;
          if (owner) {
            await this.notifications.send('trial-will-end', owner.email, {
              trialEndsAt: event.trialEndsAt ? new Date(event.trialEndsAt) : undefined,
            });
          }
        });
        return;
      case 'PAYMENT_METHOD_UPDATED':
        await this.withResolvedSubscription(
          billingEvent.id,
          event.providerCustomerId!,
          async (_subscription) => {
            // BILLING_FDD §4's `PaymentMethod` requires non-null `brand`/`last4`, but
            // `PAYMENT_METHOD_UPDATED` only carries `providerCustomerId`/`providerPaymentMethodId`
            // — neither adapter's normalized shape includes brand/last4 (that would need an
            // extra provider API call this event doesn't require of the adapter today).
            // Synthesizing a placeholder brand/last4 would violate "one real value per record,
            // never hidden" (FDD §1/§6) the moment a UI displayed it as if it were real card
            // data. Flagged as a gap in the final report rather than guessed at; this event is
            // acknowledged (marked processed) with no `PaymentMethod` row written.
            this.logger.warn(
              { providerPaymentMethodId: event.providerPaymentMethodId },
              'PAYMENT_METHOD_UPDATED: no brand/last4 on the normalized event; not writing a PaymentMethod row with synthesized card display data',
            );
          },
        );
        return;
      default:
        // Exhaustive per `NormalizedBillingEvent`'s 7-member union — `billingEvent.type` (the
        // raw DB column, not narrowed away like `event.type` is here) is used for logging.
        this.logger.error({ type: billingEvent.type }, 'processEvent: unrecognized normalized event type');
    }
  }

  /**
   * Shared "resolve companyId + Subscription.id from a provider id via bootstrap lookup, then
   * run `fn` inside that company's tenant context, then mark the BillingEvent processed" flow
   * — every event type except SUBSCRIPTION_CREATED (which already has `companyId` on the event
   * itself, see `handleSubscriptionCreated`) goes through this. `fn` receives the full,
   * pre-write `Subscription` row (not just its ids) so a caller that's about to overwrite
   * `status` (BILLING_FDD §8 revision note 2026-09-14) has the "before" value available without
   * a second read.
   */
  private async withResolvedSubscription(
    billingEventId: string,
    providerLookupValue: string,
    fn: (subscription: Subscription) => Promise<void>,
  ): Promise<void> {
    if (!providerLookupValue) {
      this.logger.error({ billingEventId }, 'withResolvedSubscription: event carries no provider id to resolve company from');
      return;
    }
    const subscription = await bootstrapLookup(
      this.prisma,
      BOOTSTRAP_SESSION_VAR,
      providerLookupValue,
      () =>
        this.prisma.subscription.findFirst({
          where: {
            OR: [{ providerSubscriptionId: providerLookupValue }, { providerCustomerId: providerLookupValue }],
          },
        }),
    );
    if (!subscription) {
      this.logger.error({ billingEventId, providerLookupValue }, 'withResolvedSubscription: no matching Subscription row — cannot resolve company');
      return;
    }
    await runWithTenantContext({ companyId: subscription.companyId }, () => fn(subscription));
    await this.markProcessed(billingEventId, subscription.companyId);
  }

  /**
   * BILLING_FDD §8 revision note (2026-09-14, product-owner) — every webhook-driven
   * `Subscription.status` write must produce an `AuditLog` row in the SAME transaction as the
   * status write, and only when the status actually changed (never on a no-op update, to avoid
   * audit noise). Mirrors `AbandonedShiftHandler.runAlertScan`/`runAutoClose`'s exact pattern:
   * build the update op, and only batch it with `AuditLogService.buildRecordOp`'s op into an
   * array-form `$transaction` when `before !== after`; otherwise just await the update alone.
   */
  private async updateSubscriptionStatusAudited(
    subscription: Subscription,
    data: Prisma.SubscriptionUpdateInput,
    newStatus: SubscriptionStatus,
    provider: PaymentProvider,
    providerEventId: string,
  ): Promise<void> {
    const updateOp = this.prisma.subscription.update({ where: { id: subscription.id }, data });
    if (newStatus === subscription.status) {
      await updateOp;
      return;
    }
    await this.prisma.$transaction([
      updateOp,
      this.auditLogService.buildRecordOp({
        companyId: subscription.companyId,
        actorUserId: null,
        action: 'billing.subscription_status_changed',
        entityType: 'Subscription',
        entityId: subscription.id,
        metadata: {
          before: subscription.status,
          after: newStatus,
          provider,
          providerEventId,
        },
      }),
    ]);
  }

  private async handleSubscriptionCreated(
    billingEventId: string,
    provider: PaymentProvider,
    providerEventId: string,
    event: Extract<StoredNormalizedEvent, { type: 'SUBSCRIPTION_CREATED' }>,
  ): Promise<void> {
    const companyId = event.companyId;
    if (!companyId) {
      this.logger.error(
        { billingEventId },
        'SUBSCRIPTION_CREATED: no companyId on the normalized event (createCheckoutSession metadata/notes missing) — cannot resolve company',
      );
      return;
    }
    await runWithTenantContext({ companyId }, async () => {
      const company = await this.prisma.company.findUnique({ where: { id: companyId } });
      if (!company) {
        this.logger.error({ billingEventId, companyId }, 'SUBSCRIPTION_CREATED: companyId on event does not match a real Company');
        return;
      }
      const mappedStatus = mapProviderStatus(provider, event.status!);
      // `updateMany` (the previous shape) has no way to read each matched row's pre-write
      // status, and the audit requirement needs exactly that — read the matching rows first
      // (same "read the before-state before opening the $transaction" precedent as
      // `AbandonedShiftHandler.runAutoClose`), then replace the bulk update with one `update`
      // op per row, each paired with an `AuditLog` op only when that row's status is actually
      // changing, all batched into a single `$transaction` so the writes and their audit rows
      // commit together.
      const matching = await this.prisma.subscription.findMany({
        where: { companyId, status: { in: LIVE_SUBSCRIPTION_STATUSES } },
      });
      if (matching.length > 0) {
        const data: Prisma.SubscriptionUpdateInput = {
          providerCustomerId: event.providerCustomerId,
          providerSubscriptionId: event.providerSubscriptionId,
          status: mappedStatus,
          currentPeriodStart: new Date(event.currentPeriodStart!),
          currentPeriodEnd: new Date(event.currentPeriodEnd!),
          // A subscription no longer reported as trialing by the provider is not honestly
          // "trialing" here either (FDD §1/§6's "one real value" principle) — clear it rather
          // than leave a stale trialEndsAt from the signup-time estimate.
          ...(mappedStatus !== SubscriptionStatus.TRIALING ? { trialEndsAt: null } : {}),
        };
        const ops: unknown[] = [];
        for (const sub of matching) {
          ops.push(this.prisma.subscription.update({ where: { id: sub.id }, data }));
          if (sub.status !== mappedStatus) {
            ops.push(
              this.auditLogService.buildRecordOp({
                companyId,
                actorUserId: null,
                action: 'billing.subscription_status_changed',
                entityType: 'Subscription',
                entityId: sub.id,
                metadata: { before: sub.status, after: mappedStatus, provider, providerEventId },
              }),
            );
          }
        }
        await this.prisma.$transaction(ops as []);
      }
      await this.invalidateFeatureFlagCache(companyId);
    });
    await this.markProcessed(billingEventId, companyId);
  }

  private async markProcessed(billingEventId: string, companyId: string): Promise<void> {
    // `BillingEvent` itself is not tenant-scoped (see its model comment) — this write needs no
    // tenant context.
    await this.prisma.billingEvent.update({
      where: { id: billingEventId },
      data: { processedAt: new Date(), companyId },
    });
  }

  /**
   * TDD §12's "invalidate on write, never leave a same-request read stale" rule, applied to
   * `FeatureFlagCacheService`'s per-`(companyId, featureKey)` keys: there's no bulk
   * delete-by-pattern on the cache service, so every catalog `Feature.key` for this company is
   * invalidated individually — cheap (the `Feature` catalog is small and platform-wide, not
   * per-company) and correct, versus adding a Redis `SCAN`-based bulk-delete just for this.
   */
  private async invalidateFeatureFlagCache(companyId: string): Promise<void> {
    const features = await this.prisma.feature.findMany({ select: { key: true } });
    await Promise.all(features.map((f) => this.featureFlagCache.deleteFeatureFlagCache(companyId, f.key)));
  }

  /**
   * BILLING_FDD §7 (Phase B2) — hourly nudge, not a status transition (see this class's doc
   * comment: status transitions are provider-webhook-driven only). Iterates per-company via
   * `runWithTenantContext`, same reasoning as `AbandonedShiftHandler.runAlertScan` — `Subscription`
   * is tenant-scoped and this system job has no request-bound tenant context of its own.
   *
   * Idempotency (never re-notify the same company every hour once past `trialEndsAt`) is
   * tracked in Redis rather than a new `Subscription` column — this is a notification-sending
   * concern, not a durable domain fact worth a schema migration for.
   */
  async runTrialExpiryScan(): Promise<void> {
    const now = new Date();
    const companies = await this.prisma.company.findMany({ select: { id: true } });

    for (const { id: companyId } of companies) {
      await runWithTenantContext({ companyId }, async () => {
        const trialing = await this.prisma.subscription.findMany({
          where: { companyId, status: SubscriptionStatus.TRIALING, trialEndsAt: { lte: now } },
        });

        for (const subscription of trialing) {
          const redisKey = `billing:trial-ended-notified:${subscription.id}`;
          const alreadyNotified = await this.redis.get(redisKey);
          if (alreadyNotified) continue;

          const company = await this.prisma.company.findUnique({ where: { id: companyId } });
          const owner = company ? await this.prisma.user.findUnique({ where: { id: company.ownerUserId } }) : null;
          if (owner) {
            await this.notifications.send('trial-will-end', owner.email, {
              trialEndsAt: subscription.trialEndsAt ?? undefined,
            });
          }
          // 30-day TTL: long enough that this hourly job never re-notifies for the same lapsed
          // trial while the provider's own webhook eventually catches up and transitions status
          // away from TRIALING (at which point this query stops matching the row anyway).
          await this.redis.set(redisKey, '1', 30 * 24 * 60 * 60);
        }
      });
    }
  }
}
