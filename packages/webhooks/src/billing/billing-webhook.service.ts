import { Prisma, PrismaClient, PaymentProvider } from '@prisma/client';
import { BaseWebhookService } from '../base-webhook.service';
import { WebhookUnmappedEventError } from '../webhook.errors';
import { PaymentProviderAdapter, NormalizedBillingEvent } from '@shift-tracker/payment-providers';
import { BillingEventProcessor } from '@shift-tracker/queue';
import { PinoLogger } from 'nestjs-pino';

/**
 * The only slice of `PrismaClient` `persist()` needs. Typed structurally against
 * `@prisma/client` rather than against `apps/api`'s own `PrismaService` class, since this
 * package (a shared, reusable package) has no dependency on that app-local class — `apps/api`'s
 * `PrismaService extends PrismaClient`, so it satisfies this type without any adapter.
 */
type BillingEventPrismaClient = Pick<PrismaClient, 'billingEvent'>;

/**
 * `provider`-scoped duplicate-delivery id: `persist()` never needs to disclose or even look up
 * the pre-existing `BillingEvent.id` on a `P2002` conflict — `BaseWebhookService.receive` never
 * calls `enqueue` for a `{ isDuplicate: true }` result (see that class's doc comment), so this
 * sentinel is never actually used as a real id anywhere. It only exists so `persist`'s return
 * type stays `{ id: string; isDuplicate: boolean }` without a second DB round-trip just to
 * discover a value that's never read for the duplicate path.
 */
const DUPLICATE_DELIVERY_SENTINEL_ID = 'duplicate-delivery';

/**
 * BILLING_FDD §6/§9/§11 (Phase B2) — one instance per provider (`apps/api`'s `BillingModule`
 * registers a `STRIPE` and a `RAZORPAY` instance via the `BILLING_WEBHOOK_SERVICE_STRIPE`/
 * `BILLING_WEBHOOK_SERVICE_RAZORPAY` tokens exported alongside this class), implementing the
 * exact "verify → parse → persist (idempotent on `(provider, providerEventId)`) → enqueue"
 * sequence that used to live inline in `BillingWebhooksController.handleWebhook`. See
 * `BaseWebhookService`'s own doc comment for the signature-verification-is-the-real-boundary
 * reasoning this class inherits.
 *
 * This is the first (and, at the time of writing, only) business-requirement-specific webhook
 * built on `BaseWebhookService` — it lives in this package, not in `apps/api`, so a second
 * business webhook only ever needs to add a sibling subclass here rather than re-deriving the
 * extraction.
 *
 * Which adapter/provider a given instance is bound to is fixed at construction (by
 * `BillingModule`'s two DI registrations), not resolved per-request — there is no company known
 * yet at a webhook route (BILLING_FDD §6's "two routes, one per provider" design), so
 * `PaymentProviderFactory` (which resolves per-Company) is the wrong tool here, same reasoning
 * `BillingWebhooksController`'s original doc comment already gave.
 */
export class BillingWebhookService extends BaseWebhookService<NormalizedBillingEvent> {
  constructor(
    private readonly provider: PaymentProvider,
    private readonly adapter: PaymentProviderAdapter,
    private readonly prisma: BillingEventPrismaClient,
    private readonly billingEventProcessor: BillingEventProcessor,
    private readonly logger: PinoLogger,
  ) {
    super();
  }

  protected verifySignature(rawBody: Buffer, headers: Record<string, string>): boolean {
    return this.adapter.verifyWebhookSignature(rawBody, headers);
  }

  protected parseEvent(rawBody: Buffer, headers: Record<string, string>): NormalizedBillingEvent {
    try {
      return this.adapter.parseWebhookEvent(rawBody, headers);
    } catch (err) {
      // Each adapter throws on an event type it has no `NormalizedBillingEvent` mapping for
      // (per its own doc comment) — re-thrown as `WebhookUnmappedEventError` so
      // `BaseWebhookService.receive` recognizes it as the "ack without processing" case rather
      // than a real parse failure.
      throw new WebhookUnmappedEventError((err as Error)?.message);
    }
  }

  protected async persist(event: NormalizedBillingEvent): Promise<{ id: string; isDuplicate: boolean }> {
    try {
      const created = await this.prisma.billingEvent.create({
        data: {
          provider: this.provider,
          providerEventId: event.providerEventId,
          type: event.type,
          // BILLING_FDD §4/§6 — the normalized event itself (not a second raw JSON.parse of
          // the body) is what the queued processor actually needs to act on; `companyId` stays
          // null here regardless of whether SUBSCRIPTION_CREATED happens to carry one on the
          // event object — resolution/attachment is the processor's job (BILLING_FDD's
          // Constraints: "insert with companyId: null initially... processor resolves/attaches
          // it"), not this service's.
          payloadRaw: event as unknown as Prisma.InputJsonValue,
          companyId: null,
        },
      });
      return { id: created.id, isDuplicate: false };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        // Duplicate delivery (BILLING_FDD §4/§6's idempotency guard) — no-op, no second job
        // enqueued (enforced by `BaseWebhookService.receive`, not here).
        this.logger.info({ providerEventId: event.providerEventId }, 'billing webhook: duplicate delivery, no-op');
        return { id: DUPLICATE_DELIVERY_SENTINEL_ID, isDuplicate: true };
      }
      throw err;
    }
  }

  protected async enqueue(id: string): Promise<void> {
    await this.billingEventProcessor.enqueueProcessEvent(id);
  }
}
