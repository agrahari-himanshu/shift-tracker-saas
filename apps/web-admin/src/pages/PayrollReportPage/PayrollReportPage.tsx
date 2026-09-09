import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { RestaurantProvider } from '../../contexts/RestaurantContext';
import { PayrollReportView } from '../../views/PayrollReportView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/restaurants/:restaurantId/reports/payroll` (frontend TDD §11).
 * OWNER/MANAGER guard, same pattern as `StaffManagementPage` — MANAGER's
 * access to *this specific* restaurant is enforced server-side (404 on
 * cross-restaurant access, `ReportingController.assertManagerAccessToRestaurant`).
 *
 * Wraps in `RestaurantProvider` and passes `restaurantId` straight through,
 * matching `PayrollPolicySettingsPage`'s exact pattern: restaurant-identity
 * resolution (list fetch, find-by-id, loading/not-found branching) lives in
 * the View, not here — a Page's only `if` is the route guard above.
 */
export function PayrollReportPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !restaurantId) return null;

  return (
    <AdminShellView>
      <RestaurantProvider>
        <PayrollReportView restaurantId={restaurantId} />
      </RestaurantProvider>
    </AdminShellView>
  );
}
