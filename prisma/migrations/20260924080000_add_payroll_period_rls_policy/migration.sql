-- Additive to 20260907180130_add_rls_policies / 20260915010000_force_row_level_security —
-- do NOT edit either of those migration files.
--
-- TDD §3/§8.3 (2026-09-24): "Payroll period locking" is now in scope. `PayrollPeriod` is a
-- tenant-owned model (companyId denormalized, §4.3) like every other model in
-- `tenant-scoping.middleware.ts`'s `TENANT_SCOPED_MODELS` set — the Prisma middleware is the
-- primary fail-closed enforcement layer, but RLS is this project's documented defense-in-depth
-- layer underneath it (TDD §4.2), and every other tenant-scoped table already carries both
-- ENABLE and FORCE (20260915010000). PayrollPeriod gets the same treatment here rather than
-- being left as a silent gap.
ALTER TABLE "PayrollPeriod" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PayrollPeriod" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "PayrollPeriod"
  USING ("companyId" = current_setting('app.current_company_id', true));
