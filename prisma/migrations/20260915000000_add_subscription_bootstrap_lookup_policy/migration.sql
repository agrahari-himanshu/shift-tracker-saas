-- Additive to 20260908151830_add_rls_bootstrap_lookup_policies / 20260909010000_add_billing_rls_policies
-- — do NOT edit either of those migration files.
--
-- BILLING_FDD §6/§9 (Phase B2): the queued `ProcessBillingEventJob` receives a webhook whose
-- normalized payload carries a provider-side id (`providerSubscriptionId` for
-- SUBSCRIPTION_UPDATED/CANCELED/INVOICE_*, `providerCustomerId` for PAYMENT_METHOD_UPDATED) but
-- no `companyId` — the same "discover my own tenant" shape TDD §4.2's 2026-09-08 "SUPERSEDES"
-- revision note already solved for Invite.tokenHash/DeviceEnrollmentCode.code/Device.id. This is
-- a fourth instance of that exact pattern, not a new mechanism: a second, narrowly-scoped
-- PERMISSIVE FOR SELECT policy on Subscription, gated on a session variable the app sets via
-- SET LOCAL (set_config) to the exact provider id being looked up, immediately before the one
-- pre-tenant-context bootstrap read (`BillingEventProcessor`'s company-resolution step).
--
-- One session variable, matched against EITHER column (Postgres combines multiple permissive
-- policies with OR; a single policy with an internal OR keeps this to one migration/one policy
-- rather than two near-identical ones) — it only ever ADDS visibility of the single row whose
-- providerSubscriptionId or providerCustomerId equals the session variable, never widens the
-- existing tenant_isolation policy, and the session variable is NULL (never matches) for every
-- other request in the system.

CREATE POLICY subscription_bootstrap_lookup ON "Subscription"
  AS PERMISSIVE FOR SELECT
  USING (
    "providerSubscriptionId" = current_setting('app.bootstrap_subscription_lookup_value', true)
    OR "providerCustomerId" = current_setting('app.bootstrap_subscription_lookup_value', true)
  );
