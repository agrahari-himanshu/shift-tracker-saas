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

- **Subscription** — `id, companyId, planId, provider (STRIPE | RAZORPAY), providerCustomerId (nullable), providerSubscriptionId (nullable), status (TRIALING | ACTIVE | PAST_DUE | CANCELED), currentPeriodStart, currentPeriodEnd, trialEndsAt (nullable), cancelAtPeriodEnd, createdAt, updatedAt`. Unique constraint: at most one `Subscription` per `companyId` with status in `{TRIALING, ACTIVE, PAST_DUE}`. *Revision note (product-owner, 2026-09-14): `providerCustomerId`/`providerSubscriptionId` are nullable, not NOT-NULL-with-a-placeholder — see §7's signup amendment for why. `provider` stays non-null: it's populated from `Company.paymentProvider` (§5), which is genuinely known at signup, unlike the other two.*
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

*Revision note (product-owner, 2026-09-14, resolves a reviewer-flagged discrepancy in Phase B1's `RazorpayAdapter.changePlan`): confirmed against Razorpay's Update Subscription API that `schedule_change_at` accepts `now` (Razorpay's own default) as well as `cycle_end`, and that `now` does perform an immediate prorated charge/refund of the amount difference between the old and new plan (subject to Razorpay's minimum-50-subunit proration floor) — i.e. Razorpay is genuinely capable of an immediate/prorated upgrade, the same shape Stripe gives via `proration_behavior: 'always_invoice'`. The wording above was not an overly optimistic assumption; it was correct, and the Phase B1 implementation diverged from it by applying `schedule_change_at: 'cycle_end'` unconditionally to every plan change instead of only to downgrades. That is an implementation bug, not a doc gap: it silently defers billing/entitlement for an upgrade a company is actively paying for, which is exactly the kind of cross-provider behavioral divergence this section exists to prevent by pushing provider differences into the adapter rather than letting them leak out as inconsistent user-facing behavior (§5's adapter precedent). Fix: `RazorpayAdapter.changePlan` must branch on whether `newPlan` is an upgrade or downgrade relative to the subscription's current plan — `schedule_change_at: 'now'` for an upgrade (`effectiveAt = now`, matching `StripeAdapter`'s immediate-effective behavior), `schedule_change_at: 'cycle_end'` for a downgrade (`effectiveAt = current_end`, unchanged). Routed to backend-engineer for the adapter fix and qa for adding the missing upgrade-vs-downgrade branch coverage to the adapter contract test suite (§12).*

*Revision note (product-owner, 2026-09-14, resolves a reviewer-flagged data-integrity gap in `PlatformAdminService.updatePaymentProvider` / `PATCH /platform/companies/:id/payment-provider`): this section's "changeable by a Platform Admin" line was written before Phase B1 gave `Subscription` real, persisted `providerCustomerId`/`providerSubscriptionId` values (§4/§7). It correctly describes the steady-state model — provider selection is per-Company, not platform-wide — but never addressed what happens when the change target already has a real, provider-tied `Subscription`: `provider`, `providerCustomerId`, and `providerSubscriptionId` are populated once, at first-checkout/webhook-confirmation time (§7), from whatever `Company.paymentProvider` was *then* — never re-synced when `paymentProvider` changes afterward. Flipping `Company.paymentProvider` on a company with a live subscription doesn't migrate anything; it just makes `PaymentProviderFactory.forCompany` resolve the *new* provider's adapter on the next `changePlan`/`cancelSubscription` call while still passing the *old* provider's `providerSubscriptionId` (`BillingService.findLiveSubscriptionOrThrow`/`requireProviderSubscriptionId`, §9) — a live billing mutation sent to a provider that has never heard of that subscription ID. Silent and destructive, not hypothetical.
  Decision: `PlatformAdminService.updatePaymentProvider` must reject (409 Conflict) whenever the target company has a **live, provider-tied** `Subscription` — precisely, a `Subscription` row with `status IN (TRIALING, ACTIVE, PAST_DUE)` **and** `providerSubscriptionId IS NOT NULL` (the identical condition `BillingService.findLiveSubscriptionOrThrow` + `requireProviderSubscriptionId` already use to gate `changePlan`/`cancelSubscription` — §9). A company with no `Subscription`, only a `CANCELED` one, or a live-but-not-yet-checked-out one (`providerSubscriptionId IS NULL`, e.g. FREE or TRIALING-pre-checkout per §7's signup note) has nothing provider-side to desync, so the provider change proceeds unconditionally exactly as today.
  This is the fail-closed default (TDD §4.1's precedent, the same one `requireProviderSubscriptionId` already applies) rather than the alternative of building a real cross-provider migration flow (cancel the old-provider subscription, create a new one on the new provider, carry over period/trial state): that's real, speculative new scope this endpoint was never framed to do (§5's original "regional-default setter" framing) and there is no current customer requirement forcing it — the same "don't build ahead of real need" lean as this document's own Open Items (§14, "no work required until that's a real requirement") and `INFRASTRUCTURE_FDD.md` §8/§10. If a genuine need to re-platform a live subscription's provider shows up later, it gets designed then, as its own explicit feature — not backed into this endpoint.
  Routed to backend-engineer to add the guard (404 for a nonexistent company as today, then this 409 check, before the `Company.paymentProvider` update) and a `ConflictException` message consistent with `requireProviderSubscriptionId`'s existing wording style; to frontend-engineer to surface that 409 as a blocking error state (not a silent failure or generic toast) on the Platform Admin company-detail provider control; to qa for e2e coverage of both branches — reject when a live provider-tied `Subscription` exists (each of TRIALING/ACTIVE/PAST_DUE with non-null `providerSubscriptionId`), allow when none exists (no `Subscription`, `CANCELED`, or null `providerSubscriptionId`).*

## 6. Webhooks & Idempotency

Two routes, one per provider: `POST /billing/webhooks/stripe`, `POST /billing/webhooks/razorpay`. Each:
1. Verifies the signature via that provider's adapter (`verifyWebhookSignature`) — reject immediately on failure.
2. Inserts a `BillingEvent` row keyed by `(provider, providerEventId)`. The unique constraint is the idempotency mechanism: a duplicate delivery (both providers retry on non-2xx, and can double-deliver even on success) fails the insert and the handler just acks 200 without reprocessing.
3. Enqueues a `ProcessBillingEventJob` on the same BullMQ/Redis infra the core FDD already uses for AI scheduling (§8.3/§8.5) and acks 200 immediately — business-logic mutation happens in the queued job, not inline in the webhook handler. Same reasoning as AI scheduling: don't hold a webhook connection open for work that can be async.

## 7. Plan Lifecycle

- **Signup:** `Company` created → (async, via `CompanyCreatedEvent`, per TDD §7.4 — not inline in the signup transaction, so `auth` stays free of a dependency on `billing`) `Subscription` created against the resolved plan (`requestedPlanKey` if given, `FREE` otherwise). Status branches on that plan's `trialDays`, not on whether a plan was explicitly requested: `trialDays > 0` → `status=TRIALING`, `trialEndsAt = now + plan.trialDays`; `trialDays = 0` (FREE's case, always — see §3) → `status=ACTIVE`, `trialEndsAt = null`. *Revision note (product-owner, 2026-09-09): the original wording here implied `TRIALING` unconditionally, which — applied to a no-`requestedPlanKey` signup landing on FREE with `trialDays=0` — produced a `Subscription` claiming a trial that was already over the instant it was created. `TRIALING` with a past/concurrent `trialEndsAt` isn't a real status, it's a lie about there being a trial in progress (the "one real value per record, never hidden" principle, FDD §1/§6) — FREE is this module's steady state (§3), not a temporary one, so it never presents as mid-trial. No payment method is required at signup for either branch (both Stripe and Razorpay support card-free trial checkout for the paid-tier/TRIALING branch; FREE never asks for one) — a method is only collected if/when the company converts to, or is directly signed up on, a paid plan.*

  *Revision note (product-owner, 2026-09-14, resolves TDD §7.4's flagged schema gap): neither branch above calls a real provider API — `createCustomer` isn't invoked at signup for either FREE or a `requestedPlanKey`-driven TRIALING signup, and `createCheckoutSession` (the only path that produces a real provider-side subscription object) is never invoked automatically at signup either (§5, §7's own Upgrade/downgrade line — `changePlan` and `createCheckoutSession` are both post-signup, Owner-initiated actions). So at the moment this `Subscription` row is created, there is no real `providerCustomerId` and no real `providerSubscriptionId` to store. Storing a placeholder in either field would violate the "one real value per record, never hidden" principle (FDD §1/§6) the moment anything downstream (a webhook match, `cancelSubscription`, `changePlan`) mistook it for a real provider reference and made a live provider API call against a value nothing on the provider's side recognizes. The fields are nullable (§4) and stay `null` at signup for both branches: `providerCustomerId` is populated only when `PaymentProviderAdapter.createCustomer` is actually called for real — the first time the company reaches a checkout/payment-method-collection flow (§9/§10) — and `providerSubscriptionId` is populated only by a `SUBSCRIPTION_CREATED` webhook (§6) confirming a real provider-side subscription object exists. Until then, `changePlan`/`cancelSubscription` (§5) must not be invoked against this `Subscription` — a `null` `providerSubscriptionId` means "no real provider subscription to act on," and the correct path for a FREE or not-yet-checked-out company to move to a paid plan is `createCheckoutSession`, not `changePlan`. This is a fail-closed guard (TDD §4.1's precedent), not a gap: calling an adapter method with a null/placeholder id is exactly the "silently permit" failure mode that principle exists to prevent. No speculative provider-object creation is added at signup to work around this — creating a real Stripe/Razorpay customer for every signup (most of which stay on FREE indefinitely) ahead of any concrete need to do so is the kind of speculative build-ahead this module's Open Items (§14) already lean against.*
- **Upgrade/downgrade:** `Company Owner` action → `changePlan` on the current adapter → `Subscription.planId` updates once the provider confirms, effective per the adapter-returned `effectiveAt` (§5).
- **Cancellation:** `Company Owner` action sets `cancelAtPeriodEnd=true`; `Subscription.status` stays `ACTIVE` through `currentPeriodEnd`, then a recurring BullMQ job transitions it into the lapse path (§8) — no separate cancellation state machine needed.

## 8. Lapse & Downgrade Behavior

Per your decision on the core FDD's open item: **downgrade to a restricted free tier, data retained — no data deletion, no hard lockout.**

On `SUBSCRIPTION_CANCELED` or a final `INVOICE_PAYMENT_FAILED` (after the provider's own dunning/retry schedule exhausts — no additional grace period layered on top of what Stripe/Razorpay already do): `Subscription.status = CANCELED`. This is a **pure addition to the core FDD's §5 Feature Flag resolution order**, not a new mechanism:

> `CompanyFeatureFlag` override (Platform Admin, unchanged) → active `Plan.featureKeys` (**new**) → catalog default.

With no active paid `Subscription`, there is no active `Plan` beyond `FREE`, so resolution falls through to `FREE.featureKeys`. Every `Restaurant`/`Staff`/`Shift`/`TimeLog` row is untouched — only gated capability (AI scheduling, device-auth tokens, etc.) turns off until the company resubscribes.

## 9. Backend Architecture

New `billing` module in `apps/api`: `PlanService`, `SubscriptionService`, `BillingWebhookController` (one route per provider per §6), `PaymentProviderFactory`. Uses the same tenant-scoped Prisma client as every other module — no special-casing.

*Revision note (plain restructuring, 2026-09-14): `PaymentProviderAdapter`, `StripeAdapter`, and `RazorpayAdapter` now live in a standalone `packages/payment-providers` package (`@shift-tracker/payment-providers`) rather than inside `apps/api`'s `billing` module — no behavior change, just moving the provider-agnostic interface and both concrete adapters out of the app so they're reusable/independently buildable. `PaymentProviderFactory` stays in `apps/api`'s `billing` module (it's NestJS DI wiring specific to this app, not part of the reusable package) and now imports `StripeAdapter`/`RazorpayAdapter`/`PaymentProviderAdapter` from `@shift-tracker/payment-providers` instead of a relative path.*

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
