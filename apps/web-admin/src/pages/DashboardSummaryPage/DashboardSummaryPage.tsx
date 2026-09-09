import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { DashboardSummaryView } from '../../views/DashboardSummaryView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/companies/:companyId/reports/dashboard` (backend TDD §18.2 —
 * `GET /companies/:id/reports/dashboard`, OWNER company-wide / MANAGER own
 * restaurant(s) scoping resolved entirely server-side via
 * `AuthorizationService.getAccessibleRestaurantIds`, same rule as the
 * audit-log endpoint). Route-level only: resolves `companyId` and renders
 * `AppShell` + the View; no business logic.
 */
export function DashboardSummaryPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !companyId) return null;

  return (
    <AdminShellView>
      <DashboardSummaryView companyId={companyId} />
    </AdminShellView>
  );
}
