import type { SubscriptionStatus } from '@prisma/client';

/**
 * BILLING_FDD §8 ("Lapse & Downgrade Behavior") + Phase B4 (§13's roadmap line: "dunning-status
 * visibility (read-only banners)") — a derived, read-only view of subscription payment-risk
 * state for `apps/web-admin`'s Billing settings screen.
 *
 * IMPORTANT — scope of what this derives: §8 only ever talks about `Subscription.status`
 * itself (the four-value `SubscriptionStatus` enum from `prisma/schema.prisma` —
 * `TRIALING | ACTIVE | PAST_DUE | CANCELED`) and explicitly declines to layer any additional
 * grace period on top of what the provider's own dunning/retry schedule already does ("after
 * the provider's own dunning/retry schedule exhausts — no additional grace period layered on
 * top of what Stripe/Razorpay already do"). It does **not** define any richer dunning-status
 * vocabulary (no "past-due" vs. "final-notice" distinction, no "trial-ending-soon" state) and
 * does **not** give any day-count threshold (e.g. "N days after PAST_DUE" or "N days before
 * `trialEndsAt`") that would be needed to compute one. Per this document's own discipline
 * (§2/§14's Out-of-Scope/Open-Items pattern), a real gap gets flagged, not guessed at — see the
 * escalation note in this module's PR/task summary. This function therefore does *exactly* what
 * §8 specifies and nothing more: a direct, literal mapping off `Subscription.status`, with
 * `ACTIVE` normalized to `NONE` (no payment-risk signal) since "ACTIVE" alone isn't itself a
 * dunning state worth a banner. `TRIALING`/`PAST_DUE`/`CANCELED` pass through unchanged because
 * they *are* the exact vocabulary §8/the schema already define — inventing different display
 * labels for them would be adding vocabulary the doc never specified, not simplifying it.
 *
 * No `trialEndsAt`/`currentPeriodEnd`-based proximity state (e.g. "trial ending soon") is
 * computed here — see the escalation note above; that would require a day-count threshold §8
 * never specifies, and `runTrialExpiryScan` (Phase B2, `billing-event.handler.ts`) already owns
 * the one trial-expiry behavior the doc does specify (notify once `trialEndsAt` has passed).
 */
export type DunningStatus = 'NONE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED';

export function computeDunningStatus(subscription: { status: SubscriptionStatus }): DunningStatus {
  switch (subscription.status) {
    case 'PAST_DUE':
      return 'PAST_DUE';
    case 'CANCELED':
      return 'CANCELED';
    case 'TRIALING':
      return 'TRIALING';
    case 'ACTIVE':
    default:
      return 'NONE';
  }
}
