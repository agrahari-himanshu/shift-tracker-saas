-- Additive to 20260907180130_add_rls_policies — do NOT edit that migration file.
-- TDD §4.2 revision note (2026-09-08, "SUPERSEDES the above two paragraphs"): a second,
-- narrowly-scoped PERMISSIVE FOR SELECT policy per table, gated on a session variable the app
-- sets via SET LOCAL (set_config) to the exact token/code being looked up, immediately before
-- the one pre-auth bootstrap read (CompaniesService.acceptInvite / DevicesService.
-- redeemEnrollmentCode). Postgres combines multiple permissive policies on the same
-- table/command with OR, so this only ever ADDS visibility of the single row whose
-- token/code column equals the session variable — it never widens the existing
-- tenant_isolation policy, and the session variable is NULL (never matches) for every other
-- request in the system.

CREATE POLICY invite_bootstrap_lookup ON "Invite"
  AS PERMISSIVE FOR SELECT
  USING ("tokenHash" = current_setting('app.bootstrap_invite_token_hash', true));

CREATE POLICY enrollment_bootstrap_lookup ON "DeviceEnrollmentCode"
  AS PERMISSIVE FOR SELECT
  USING ("code" = current_setting('app.bootstrap_enrollment_code', true));
