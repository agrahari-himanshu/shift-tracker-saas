import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { PayrollPolicySettingsView } from '../../views/PayrollPolicySettingsView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/companies/:companyId/payroll-policy`. OWNER-only — policy changes
 * affect pay calculation company-wide (backend TDD §8's write-access rule
 * for both `CompanyPayrollPolicyController` and `RestaurantPayrollPolicyController`).
 */
export function PayrollPolicySettingsPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequireRole(['OWNER']);

  if (!isAllowed || !companyId) return null;

  return (
    <AdminShellView>
      <PayrollPolicySettingsView companyId={companyId} />
    </AdminShellView>
  );
}
