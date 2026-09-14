/**
 * DI tokens for the two per-provider `BillingWebhookService` instances `BillingModule` (in
 * `apps/api`) registers as custom providers — mirrors the `BILLING_EVENT_HANDLERS` token
 * pattern already used in that module rather than inventing a new DI style for this one case.
 */
export const BILLING_WEBHOOK_SERVICE_STRIPE = Symbol('BILLING_WEBHOOK_SERVICE_STRIPE');
export const BILLING_WEBHOOK_SERVICE_RAZORPAY = Symbol('BILLING_WEBHOOK_SERVICE_RAZORPAY');
