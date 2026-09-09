import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { RestaurantProvider } from '../../contexts/RestaurantContext';
import { PayrollPolicySettingsView } from '../../views/PayrollPolicySettingsView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/companies/:companyId/payroll-policy`. OWNER-only — policy changes
 * affect pay calculation company-wide (backend TDD §8's write-access rule
 * for both `CompanyPayrollPolicyController` and `RestaurantPayrollPolicyController`).
 *
 * Wraps in `RestaurantProvider` because the View's restaurant-scope picker
 * calls `useRestaurantManagement()` (frontend TDD §5's read-only third-hook
 * allowance) — without the provider, `useRestaurantContext()` falls back to
 * an unset `restaurantList` and crashes the View on render.
 */
export function PayrollPolicySettingsPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequireRole(['OWNER']);

  if (!isAllowed || !companyId) return null;

  return (
    <AdminShellView>
      <RestaurantProvider>
        <PayrollPolicySettingsView companyId={companyId} />
      </RestaurantProvider>
    </AdminShellView>
  );
}
