/**
 * Thrown by an implementation's `verifySignature` (or, more precisely, returned as `false` from
 * it and translated to this error by `BaseWebhookService.receive`) when a webhook delivery
 * fails signature verification. Callers (e.g. an HTTP controller) catch this and respond
 * unauthorized — no persistence happens before this check passes, mirroring the
 * "signature verification IS the security boundary here, not a framework guard" reasoning this
 * base class was extracted from (`billing-webhooks.controller.ts`'s original doc comment).
 */
export class WebhookSignatureError extends Error {
  constructor(message = 'Invalid webhook signature.') {
    super(message);
    this.name = 'WebhookSignatureError';
  }
}

/**
 * Thrown by an implementation's `parseEvent` when the raw delivery is for an event type/shape
 * the implementation has no normalized handling for. This is expected, ordinary traffic (a
 * provider retrying an event type we've never mapped is not an attack and not a bug) — a
 * provider retry won't fix it, so `BaseWebhookService.receive` catches it, writes nothing, and
 * reports `{ status: 'unmapped' }` so the caller can still ack the delivery.
 */
export class WebhookUnmappedEventError extends Error {
  constructor(message = 'No normalized handling for this webhook event type.') {
    super(message);
    this.name = 'WebhookUnmappedEventError';
  }
}
