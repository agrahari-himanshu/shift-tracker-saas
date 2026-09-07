-- Enable RLS on tenant-scoped tables and create isolation policies
-- (TDD §4.2 — defense-in-depth layer, enforced when app role is non-superuser)

-- Restaurant table
ALTER TABLE "Restaurant" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Restaurant"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- RestaurantManager table
ALTER TABLE "RestaurantManager" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "RestaurantManager"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- Staff table
ALTER TABLE "Staff" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Staff"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- Shift table
ALTER TABLE "Shift" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Shift"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- TimeLog table
ALTER TABLE "TimeLog" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "TimeLog"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- Device table
ALTER TABLE "Device" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Device"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- DeviceEnrollmentCode table
ALTER TABLE "DeviceEnrollmentCode" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "DeviceEnrollmentCode"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- CompanyFeatureFlag table
ALTER TABLE "CompanyFeatureFlag" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "CompanyFeatureFlag"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- PayrollAdjustmentPolicy table
ALTER TABLE "PayrollAdjustmentPolicy" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "PayrollAdjustmentPolicy"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);

-- Invite table
ALTER TABLE "Invite" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Invite"
  USING ("companyId" = current_setting('app.current_company_id', true)::uuid);
