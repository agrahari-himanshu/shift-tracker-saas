import { WebhookSignatureError, WebhookUnmappedEventError } from './webhook.errors';
import { WebhookReceiveResult } from './webhook.types';

/**
 * Reusable "verify → parse → persist (idempotently) → enqueue" template-method boilerplate,
 * extracted from `apps/api/src/billing/billing-webhooks.controller.ts`'s original inline
 * `handleWebhook`, which duplicated this exact shape once per provider (STRIPE/RAZORPAY).
 *
 * Deliberately a plain abstract class, NOT a NestJS dynamic module — mirrors
 * `@shift-tracker/queue`'s `BaseQueueService` precedent: the concrete subclasses this replaces
 * are registered as ordinary providers in their owning feature module today, so this base
 * class follows that shape rather than introducing a new registration pattern. It also carries
 * no Nest runtime coupling at all (no `OnModuleInit`/DI decorators) since verify/parse/persist/
 * enqueue is pure request-handling logic, not a lifecycle-managed resource like a Queue/Worker.
 *
 * Ordering invariant (moved here from the original controller's doc comment, since it's now
 * this class's responsibility to preserve): signature verification runs BEFORE any persistence
 * — `receive()` never calls `persist` unless `verifySignature` returned true. Signature
 * verification IS the real security boundary for a webhook route, not a framework guard sitting
 * in front of it (an unauthenticated route by construction — there is no company/session known
 * yet). A rate limit in front of this class (the caller's job, not this base class's) is a
 * coarse abuse guard only, never a substitute for this check.
 *
 * `TEvent` is the caller's own normalized event shape (e.g. billing's `NormalizedBillingEvent`)
 * — this base class has no opinion on what it looks like.
 */
export abstract class BaseWebhookService<TEvent> {
  /** Verifies the raw delivery's signature against the configured secret. Returns a boolean
   * rather than throwing directly — `receive()` is the single place that translates a `false`
   * into a thrown `WebhookSignatureError`, so every subclass gets identical failure semantics. */
  protected abstract verifySignature(rawBody: Buffer, headers: Record<string, string>): boolean;

  /** Parses a signature-verified raw delivery into this service's normalized `TEvent` shape.
   * Implementations throw `WebhookUnmappedEventError` for an event type/shape they have no
   * normalized handling for — expected, ordinary traffic (see that error's doc comment), not a
   * signature/security failure. */
  protected abstract parseEvent(rawBody: Buffer, headers: Record<string, string>): TEvent;

  /** Idempotently persists a parsed event. `isDuplicate: true` means this delivery was already
   * recorded (e.g. a unique-constraint conflict on a second delivery of the same provider event
   * id) — `id` must still be populated in that case (a stable value the implementation can
   * produce without a second lookup), since `receive()` returns it on the `duplicate` result
   * even though `enqueue` is skipped for it. */
  protected abstract persist(event: TEvent): Promise<{ id: string; isDuplicate: boolean }>;

  /** Queues follow-up processing for a freshly-persisted (non-duplicate) event by id. Never
   * called for a duplicate delivery — enqueuing twice for the same underlying event is exactly
   * the double-processing the persist-layer's idempotency check exists to prevent. */
  protected abstract enqueue(id: string): Promise<void>;

  /**
   * The template method: verify, parse, persist, and conditionally enqueue. Every subclass
   * (per provider, per webhook source) gets this exact sequencing for free instead of
   * re-implementing it.
   */
  async receive(rawBody: Buffer, headers: Record<string, string>): Promise<WebhookReceiveResult<TEvent>> {
    if (!this.verifySignature(rawBody, headers)) {
      throw new WebhookSignatureError();
    }

    let event: TEvent;
    try {
      event = this.parseEvent(rawBody, headers);
    } catch (err) {
      if (err instanceof WebhookUnmappedEventError) {
        return { status: 'unmapped' };
      }
      throw err;
    }

    const { id, isDuplicate } = await this.persist(event);

    if (isDuplicate) {
      return { status: 'duplicate', event, id };
    }

    await this.enqueue(id);
    return { status: 'processed', event, id };
  }
}
