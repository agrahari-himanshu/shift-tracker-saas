/**
 * Domain-logic boundary for `BillingEventProcessor` — webhook-event dispatch, Subscription
 * status transitions, Invoice writes, and trial-expiry notifications are billing domain logic
 * (BILLING_FDD §6/§7/§8/§9), not generic queue plumbing. The concrete implementation,
 * `BillingEventHandler`, lives in `apps/api/src/billing/billing-event.handler.ts` and is bound
 * to `BILLING_EVENT_HANDLERS` in `BillingModule`.
 */
export interface BillingEventHandlers {
  processEvent(billingEventId: string): Promise<void>;
  runTrialExpiryScan(): Promise<void>;
}

export const BILLING_EVENT_HANDLERS = Symbol('BILLING_EVENT_HANDLERS');
