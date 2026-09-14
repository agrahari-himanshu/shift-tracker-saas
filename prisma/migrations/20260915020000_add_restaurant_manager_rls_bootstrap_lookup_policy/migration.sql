-- Additive to 20260907180130_add_rls_policies / 20260908151830_add_rls_bootstrap_lookup_policies
-- / 20260908200000_add_device_rls_bootstrap_lookup_policy / 20260915000000_add_subscription_
-- bootstrap_lookup_policy — do NOT edit any of those migration files.
--
-- Bug: `AuthService.fetchMembershipsAndAssignments` (called from `login`/`refresh`, both
-- pre-auth with no `companyId` resolved yet) does a plain `restaurantManager.findMany({ where:
-- { userId } })` to discover which restaurant(s) a Restaurant-Manager-only user (no
-- `CompanyMembership` row at all) is assigned to. `RestaurantManager` is in
-- `TENANT_SCOPED_MODELS` (TDD §4.1), so `tenantScopingMiddleware` fail-closed-throws on this
-- query every time, 500ing every login/refresh for every user. This is the same "discover my
-- own tenant" shape TDD §4.2's 2026-09-08 "SUPERSEDES" revision note already solved for
-- Invite.tokenHash/DeviceEnrollmentCode.code/Device.id, and BILLING_FDD's
-- Subscription.providerSubscriptionId/providerCustomerId — another instance of that existing
-- pattern, not a new mechanism.
--
-- Unlike those single-row lookups, this bootstrap read can legitimately return MULTIPLE rows
-- for one session-variable value (a user can manage more than one restaurant), so the policy
-- predicate is an equality against `userId` rather than a unique token/code/id — Postgres still
-- combines this PERMISSIVE policy with the existing `tenant_isolation` policy via OR, so it
-- only ever ADDS visibility of the row(s) whose `userId` equals the session variable being
-- looked up; it never widens `tenant_isolation`, and the variable is NULL/non-matching for
-- every other request in the system.
--
-- `AuthService.fetchMembershipsAndAssignments` now calls the shared `bootstrapLookup()` helper,
-- which sets `set_config('app.bootstrap_restaurant_manager_user_id', <userId>, true)` batched
-- into the same `$transaction` as the read (same pattern as every other `*_bootstrap_lookup`
-- policy above).

CREATE POLICY restaurant_manager_bootstrap_lookup ON "RestaurantManager"
  AS PERMISSIVE FOR SELECT
  USING ("userId" = current_setting('app.bootstrap_restaurant_manager_user_id', true));
