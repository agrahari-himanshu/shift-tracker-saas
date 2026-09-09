-- Enable RLS on the Phase B0 tenant-scoped billing tables and create isolation policies
-- (TDD §4.2 — defense-in-depth layer, enforced when app role is non-superuser). Mirrors
-- migration 20260907180130_add_rls_policies exactly, for the three billing tables added in
-- 20260909000000_add_billing_b0_schema that carry a required (non-nullable) companyId:
-- Subscription, Invoice, PaymentMethod. `Plan` is a platform-defined catalog (no companyId) and
-- `BillingEvent` has a nullable companyId written from an unauthenticated webhook route with no
-- tenant context (same precedent as `AuditLog`, which also has no RLS policy) — neither gets a
-- policy here; BILLING_FDD §4's "billing data isn't a special case" applies to the three tables
-- below, which are genuinely tenant-owned like every other table in that list.

-- Subscription table
ALTER TABLE "Subscription" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Subscription"
  USING ("companyId" = current_setting('app.current_company_id', true));

-- Invoice table
ALTER TABLE "Invoice" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Invoice"
  USING ("companyId" = current_setting('app.current_company_id', true));

-- PaymentMethod table
ALTER TABLE "PaymentMethod" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "PaymentMethod"
  USING ("companyId" = current_setting('app.current_company_id', true));
