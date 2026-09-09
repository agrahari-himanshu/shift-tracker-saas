# Shift Tracker SaaS — Billing & Subscriptions Feature Design Document

Status: Draft v1 (pending review)
Relationship to core FDD: extends `FEATURE_DESIGN.md`. Depends on §4 (Company), §5 (Feature Flags), and §8.3 (Redis/BullMQ) from that document; does not modify anything else in it beyond the Feature Flag resolution order (§8 below).

## 1. Purpose

Company provisioning and payment-provider integration were explicitly excluded from the core FDD, to be designed once as their own sub-project — this is that document. The requirement driving the design: **payment-provider-agnostic**, with a clear interface so the provider can be chosen, switched, or run multiple-at-once (e.g. new signups on one provider without forcing a migration of existing companies), and validated against two providers with genuinely different integration shapes (Stripe: standard Western SaaS billing; Razorpay: India-focused, different auth/webhook/tax model) so the abstraction isn't accidentally Stripe-shaped.

## 2. Out of Scope

- Usage-based metering (flat tiers only for v1 — see §3).
- Multi-currency/regional tax computation depth (VAT/GST correctness) beyond what each provider's own tax handling already gives us — flagged in §12.
- Enterprise custom/negotiated pricing contracts.
- A third or later payment provider beyond Stripe/Razorpay — the interface is designed to make this cheap, but no third adapter is built now.

## 3. Plan Model: Flat Tiers

**`Plan`** (platform-defined catalog, not per-company): `id, key (FREE | PRO | ENTERPRISE), name, priceAmount, currency, billingInterval (MONTHLY | YEARLY), trialDays (0 = none, default 14 for paid tiers), maxRestaurants (nullable = unlimited), maxStaffPerRestaurant (nullable), featureKeys (string[], references core FDD §5 Feature.key), isActive, createdAt, updatedAt`.

`FREE` is always a real, non-deletable row — it's the fallback every lapsed/canceled company resolves to (§8), not a special-cased null state. `FREE.trialDays = 0` — this is load-bearing, not incidental: it's what makes the §7 signup branch on `trialDays` (rather than on whether a plan was explicitly requested) resolve FREE to `ACTIVE` and every paid tier to `TRIALING`.

## 4. Domain Model

- **Subscription** — `id, companyId, planId, provider (STRIPE | RAZORPAY), providerCustomerId, providerSubscriptionId, status (TRIALING | ACTIVE | PAST_DUE | CANCELED), currentPeriodStart, currentPeriodEnd, trialEndsAt (nullable), cancelAtPeriodEnd, createdAt, updatedAt`. Unique constraint: at most one `Subscription` per `companyId` with status in `{TRIALING, ACTIVE, PAST_DUE}`.
- **Invoice** — `id, subscriptionId, provider, providerInvoiceId, amount, currency, status (PENDING | PAID | FAILED | VOID), issuedAt, paidAt (nullable), createdAt`.
- **PaymentMethod** — `id, companyId, provider, providerPaymentMethodId, brand, last4, isDefault, createdAt`. Display reference only — raw card data never touches our infrastructure (see §9, hosted checkout).
- **BillingEvent** — `id, provider, providerEventId, type, payloadRaw (JSON), receivedAt, processedAt (nullable), companyId (nullable until resolved)`. Unique constraint on `(provider, providerEventId)` — this is the idempotency guard against webhook retries, not a convenience log.

All four are tenant-owned by `companyId`, scoped through the same Prisma-middleware + RLS pattern as every other table in the core FDD (§4.3) — billing data isn't a special case.

## 5. Payment Provider Abstraction

```ts
interface PaymentProviderAdapter {
  createCustomer(company: Company): Promise<{ providerCustomerId: string }>;
  createCheckoutSession(company: Company, plan: Plan): Promise<{ checkoutUrl: string }>;
  cancelSubscription(providerSubscriptionId: string, atPeriodEnd: boolean): Promise<void>;
  changePlan(providerSubscriptionId: string, newPlan: Plan): Promise<{ effectiveAt: Date }>;
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string>): boolean;
  parseWebhookEvent(rawBody: Buffer, headers: Record<string, string>): NormalizedBillingEvent;
}

type NormalizedBillingEvent =
  | { type: 'SUBSCRIPTION_CREATED'; providerSubscriptionId: string; ... }
  | { type: 'SUBSCRIPTION_UPDATED'; ... }
  | { type: 'SUBSCRIPTION_CANCELED'; ... }
  | { type: 'INVOICE_PAID'; ... }
  | { type: 'INVOICE_PAYMENT_FAILED'; ... }
  | { type: 'TRIAL_WILL_END'; ... }
  | { type: 'PAYMENT_METHOD_UPDATED'; ... };
```

`BillingService` (and everything else in the `billing` module) depends only on this interface — it never imports the Stripe or Razorpay SDK directly. Provider-specific code lives entirely inside `StripeAdapter`/`RazorpayAdapter` and each provider's own webhook route.

**Provider selection is per-Company** (`Company.paymentProvider: STRIPE | RAZORPAY`), set at signup (platform-configured default, e.g. by region) and changeable by a Platform Admin — not a single platform-wide switch. This is what makes "run multiple providers at once, switch without migrating everyone" actually true rather than aspirational: a `PaymentProviderFactory` resolves the adapter per-request from `company.paymentProvider`.

**Proration/upgrade differences are absorbed by the adapter, not the core logic.** Stripe prorates immediate upgrades automatically; Razorpay's proration support is more limited, so `RazorpayAdapter.changePlan` normalizes a downgrade to take effect at period end and returns that as `effectiveAt` — `BillingService` only ever reads the normalized `effectiveAt`, never provider-specific proration math.

## 6. Webhooks & Idempotency

Two routes, one per provider: `POST /billing/webhooks/stripe`, `POST /billing/webhooks/razorpay`. Each:
1. Verifies the signature via that provider's adapter (`verifyWebhookSignature`) — reject immediately on failure.
2. Inserts a `BillingEvent` row keyed by `(provider, providerEventId)`. The unique constraint is the idempotency mechanism: a duplicate delivery (both providers retry on non-2xx, and can double-deliver even on success) fails the insert and the handler just acks 200 without reprocessing.
3. Enqueues a `ProcessBillingEventJob` on the same BullMQ/Redis infra the core FDD already uses for AI scheduling (§8.3/§8.5) and acks 200 immediately — business-logic mutation happens in the queued job, not inline in the webhook handler. Same reasoning as AI scheduling: don't hold a webhook connection open for work that can be async.

## 7. Plan Lifecycle

- **Signup:** `Company` created → (async, via `CompanyCreatedEvent`, per TDD §7.4 — not inline in the signup transaction, so `auth` stays free of a dependency on `billing`) `Subscription` created against the resolved plan (`requestedPlanKey` if given, `FREE` otherwise). Status branches on that plan's `trialDays`, not on whether a plan was explicitly requested: `trialDays > 0` → `status=TRIALING`, `trialEndsAt = now + plan.trialDays`; `trialDays = 0` (FREE's case, always — see §3) → `status=ACTIVE`, `trialEndsAt = null`. *Revision note (product-owner, 2026-09-09): the original wording here implied `TRIALING` unconditionally, which — applied to a no-`requestedPlanKey` signup landing on FREE with `trialDays=0` — produced a `Subscription` claiming a trial that was already over the instant it was created. `TRIALING` with a past/concurrent `trialEndsAt` isn't a real status, it's a lie about there being a trial in progress (the "one real value per record, never hidden" principle, FDD §1/§6) — FREE is this module's steady state (§3), not a temporary one, so it never presents as mid-trial. No payment method is required at signup for either branch (both Stripe and Razorpay support card-free trial checkout for the paid-tier/TRIALING branch; FREE never asks for one) — a method is only collected if/when the company converts to, or is directly signed up on, a paid plan.*
- **Upgrade/downgrade:** `Company Owner` action → `changePlan` on the current adapter → `Subscription.planId` updates once the provider confirms, effective per the adapter-returned `effectiveAt` (§5).
- **Cancellation:** `Company Owner` action sets `cancelAtPeriodEnd=true`; `Subscription.status` stays `ACTIVE` through `currentPeriodEnd`, then a recurring BullMQ job transitions it into the lapse path (§8) — no separate cancellation state machine needed.

## 8. Lapse & Downgrade Behavior

Per your decision on the core FDD's open item: **downgrade to a restricted free tier, data retained — no data deletion, no hard lockout.**

On `SUBSCRIPTION_CANCELED` or a final `INVOICE_PAYMENT_FAILED` (after the provider's own dunning/retry schedule exhausts — no additional grace period layered on top of what Stripe/Razorpay already do): `Subscription.status = CANCELED`. This is a **pure addition to the core FDD's §5 Feature Flag resolution order**, not a new mechanism:

> `CompanyFeatureFlag` override (Platform Admin, unchanged) → active `Plan.featureKeys` (**new**) → catalog default.

With no active paid `Subscription`, there is no active `Plan` beyond `FREE`, so resolution falls through to `FREE.featureKeys`. Every `Restaurant`/`Staff`/`Shift`/`TimeLog` row is untouched — only gated capability (AI scheduling, device-auth tokens, etc.) turns off until the company resubscribes.

## 9. Backend Architecture

New `billing` module in `apps/api`: `PlanService`, `SubscriptionService`, `BillingWebhookController` (one route per provider per §6), `PaymentProviderAdapter` + `StripeAdapter` + `RazorpayAdapter`, `PaymentProviderFactory`. Uses the same tenant-scoped Prisma client as every other module — no special-casing.

## 10. Frontend

A Billing settings screen in `apps/web-admin`, visible only to the **Company Owner** role (not Restaurant Manager) — current plan, usage against `Plan` limits, invoice history, and a "change plan"/"cancel" action. Plan changes and payment-method collection redirect to the provider's **hosted checkout/billing portal** (Stripe Billing Portal, Razorpay's equivalent) rather than a custom card form — this is what keeps PCI scope minimal; raw card data never reaches our servers.

## 11. Security

- Webhook signature verification is mandatory before any processing (§6) — each adapter implements its provider's own scheme (Stripe: HMAC with a signing secret; Razorpay: HMAC-SHA256 with a webhook secret).
- Provider API keys/secrets are stored in AWS Secrets Manager (see `INFRASTRUCTURE_FDD.md` §5) — never committed to the repo or baked into container images.
- `BillingEvent`'s unique constraint (§4/§6) is the concrete mechanism preventing a retried webhook from double-applying an effect (e.g. double-crediting a plan change).

## 12. Testing Strategy

- **Adapter contract suite:** one shared behavioral test spec run against both `StripeAdapter` and `RazorpayAdapter` (against each provider's test-mode sandbox) — asserts both satisfy identical behavior (`createCheckoutSession` returns a usable URL, `cancelSubscription` is idempotent, etc.). This is what actually proves the interface isn't secretly Stripe-shaped, not just a claim.
- **Webhook idempotency test:** replaying an identical payload twice must not double-process (asserts the §4/§6 unique-constraint mechanism).
- **Lapse simulation test:** canceling a subscription asserts `FeatureFlagService.resolve()` falls back to `FREE.featureKeys` and that no tenant data (`Restaurant`/`Staff`/`Shift`/`TimeLog`) is mutated or deleted.

## 13. Phased Roadmap

Sequenced after the core FDD's Phase 1 (requires `Company`/`CompanyMembership` and the Feature Flag system to already exist).

| Phase | Scope |
|---|---|
| B0 | `Plan`/`Subscription`/`Invoice`/`BillingEvent` schema; `PaymentProviderAdapter` interface + `StripeAdapter` |
| B1 | `RazorpayAdapter` + per-company provider selection (proves the interface is genuinely generic) |
| B2 | Webhook processing pipeline (BullMQ), idempotency, lapse/downgrade → Feature Flag resolution (§8) |
| B3 | Billing settings UI in `web-admin`, hosted checkout/portal integration |
| B4 | Trial-expiry notifications, dunning-status visibility (read-only banners), invoice history UI |

## 14. Open Items

- Tax computation depth (VAT/GST correctness) beyond each provider's built-in handling.
- Annual-plan proration edge cases (e.g. mid-year downgrade on a yearly billing interval).
- Enterprise custom/negotiated pricing — likely a manually-managed `Subscription` row with no live provider link, not designed here.
- A third payment provider, if/when actually needed — the adapter interface is the seam; no work is required here until that's a real requirement.
- **Plan-tiered usage quotas** (e.g. AI generations/month per plan) beyond the flat, plan-independent per-company safety-net rate limit already in `TDD/TECHNICAL_DESIGN.md` §12 — a natural extension once this module ships and real usage data exists to size quotas against.
- **India data residency (DPDP Act).** This document targets Razorpay specifically to serve India-based companies, but `INFRASTRUCTURE_FDD.md` assumes a single-region AWS deployment with no data-residency differentiation. Supporting Razorpay as a payment provider does not, by itself, satisfy India data-residency expectations for the underlying application data. Revisit before actively selling into India — see `INFRASTRUCTURE_FDD.md` §12 for the matching open item.
