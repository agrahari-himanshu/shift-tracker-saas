import { AdminShellView } from '../views/AdminShellView';
import { DashboardView } from '../views/DashboardView';

/** Route: `/`. No route guard beyond authentication (any logged-in company user lands here). */
export function DashboardPage() {
  return (
    <AdminShellView>
      <DashboardView />
    </AdminShellView>
  );
}
