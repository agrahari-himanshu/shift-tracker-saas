-- Additive to 20260907180130_add_rls_policies and 20260909010000_add_billing_rls_policies
-- — do NOT edit either of those migration files.
--
-- Bug found during Group 6 test-coverage backfill (confirmed via raw psql against real
-- dockerized Postgres, and via `git stash` to be pre-existing rather than a regression):
-- every RLS-protected table below has `relrowsecurity = t` but NOT `relforcerowsecurity = t`.
-- The app connects as `shift_tracker_app`, which owns these tables — Postgres skips RLS
-- entirely for a table's owning role unless `FORCE ROW LEVEL SECURITY` is also set (RLS with
-- `ENABLE` alone only applies to non-owner roles). TDD §4.2 describes RLS as a defense-in-depth
-- layer underneath the app-level `tenantScopingMiddleware`/Prisma extension — without
-- `FORCE`, that layer was a no-op for the actual application connection the whole time.
--
-- This does not affect the bootstrap-lookup PERMISSIVE policies added in
-- 20260908151830_add_rls_bootstrap_lookup_policies, 20260908200000_add_device_rls_bootstrap_lookup_policy,
-- and 20260915000000_add_subscription_bootstrap_lookup_policy — FORCE ROW LEVEL SECURITY still
-- lets those app-issued bootstrap reads through, since it only changes whether the table OWNER
-- is subject to RLS at all, not which policies apply once RLS is in effect.

ALTER TABLE "Restaurant" FORCE ROW LEVEL SECURITY;
ALTER TABLE "RestaurantManager" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Staff" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Shift" FORCE ROW LEVEL SECURITY;
ALTER TABLE "TimeLog" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Device" FORCE ROW LEVEL SECURITY;
ALTER TABLE "DeviceEnrollmentCode" FORCE ROW LEVEL SECURITY;
ALTER TABLE "CompanyFeatureFlag" FORCE ROW LEVEL SECURITY;
ALTER TABLE "PayrollAdjustmentPolicy" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Invite" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Subscription" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Invoice" FORCE ROW LEVEL SECURITY;
ALTER TABLE "PaymentMethod" FORCE ROW LEVEL SECURITY;
