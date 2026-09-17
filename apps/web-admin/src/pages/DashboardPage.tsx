import { AdminShellView } from '../views/AdminShellView';
import { DashboardView } from '../views/DashboardView';
import { useRequireRole } from '../hooks/useRequireRole';

/** Route: `/`. Any logged-in company user lands here (OWNER or MANAGER). */
export function DashboardPage() {
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed) return null;

  return (
    <AdminShellView>
      <DashboardView />
    </AdminShellView>
  );
}
