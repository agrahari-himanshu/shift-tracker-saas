/**
 * Outcome of `BaseWebhookService.receive`, discriminated on `status`:
 *  - `unmapped` — `parseEvent` threw `WebhookUnmappedEventError`; nothing was persisted or
 *    enqueued. No `event`/`id` — there is nothing normalized to report.
 *  - `duplicate` — `persist` reported `isDuplicate: true` (e.g. a unique-constraint conflict on
 *    a second delivery of the same provider event id); `enqueue` was deliberately NOT called.
 *  - `processed` — a fresh, non-duplicate event was persisted and its id was handed to
 *    `enqueue`.
 *
 * Deliberately does not carry an HTTP status or response body — that mapping (401 on a thrown
 * `WebhookSignatureError`, 200 `{received:true}` for every member of this union) is the
 * caller's job, not this shared package's; a webhook provider's own retry/ack semantics are the
 * caller's domain concern.
 */
export type WebhookReceiveResult<TEvent> =
  | { status: 'unmapped' }
  | { status: 'duplicate'; event: TEvent; id: string }
  | { status: 'processed'; event: TEvent; id: string };
