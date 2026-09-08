-- Additive to 20260907180130_add_rls_policies and 20260908151830_add_rls_bootstrap_lookup_policies
-- — do NOT edit either of those migration files.
--
-- Bug found while wiring up the `timelogs` kiosk punch endpoints (TDD §9/§5): every punch
-- endpoint's guard (`DeviceAuthGuard`) calls `DevicesService.verifyDeviceToken`, whose
-- `Device` lookup is a raw `$queryRaw` by `id` with NO company context established yet (it IS
-- the authentication — there's no JWT/`TenantGuard` on a kiosk request). `Device` has been
-- RLS-protected since `20260907180130_add_rls_policies` with `tenant_isolation` requiring
-- `"companyId" = current_setting('app.current_company_id', true)`, but `verifyDeviceToken`
-- never sets that session variable before its read — so the row was actually invisible under
-- RLS the entire time. This escaped detection because a pooled connection can carry a residual
-- `app.current_company_id` value left over from a PRECEDING request on the same connection
-- (Prisma's raw `SET LOCAL`/`set_config(..., true)` calls are session-scoped when issued
-- outside an explicit `BEGIN`/`COMMIT`, so they persist on that physical connection past the
-- query that set them) — in a single-connection-pool test/dev environment, that residual value
-- often happens to already equal the correct company, masking the bug. Under any real
-- multi-tenant traffic (or a wider pool), this is exactly the fail-CLOSED behavior the platform
-- is built around: it doesn't leak cross-tenant data, it just makes the kiosk punch flow itself
-- unreliable — the actual fix is a real bootstrap-lookup policy, mirroring
-- `enrollment_bootstrap_lookup`/`invite_bootstrap_lookup` exactly (same reasoning: Postgres
-- combines multiple PERMISSIVE policies on the same table/command with OR, so this only ever
-- ADDS visibility of the single row whose `id` equals the session variable being looked up —
-- it never widens `tenant_isolation`, and the variable is NULL/non-matching for every other
-- request in the system).
--
-- `DevicesService.verifyDeviceToken`/`mintDeviceToken` now call
-- `set_config('app.bootstrap_device_id', <deviceId>, true)` immediately before this raw read,
-- batched into the same `$transaction` as the read (same pattern as
-- `redeemEnrollmentCode`'s `app.bootstrap_enrollment_code` step).

CREATE POLICY device_bootstrap_lookup ON "Device"
  AS PERMISSIVE FOR SELECT
  USING ("id" = current_setting('app.bootstrap_device_id', true));
