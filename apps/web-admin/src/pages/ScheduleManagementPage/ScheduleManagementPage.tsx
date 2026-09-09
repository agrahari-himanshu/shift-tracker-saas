import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { ShiftProvider } from '../../contexts/ShiftContext';
import { StaffProvider } from '../../contexts/StaffContext';
import { ScheduleManagementView } from '../../views/ScheduleManagementView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/restaurants/:restaurantId/schedule`. OWNER/MANAGER route guard.
 *
 * Deviation from the plan: no "Schedule" nav-rail entry is added here.
 * `AdminShellView.navItems` currently only surfaces company-scoped links
 * (`team`, `restaurants`); adding a restaurant-scoped entry would need
 * `AdminShellView` to receive a `restaurantId` from the active route, which
 * is routing/shell plumbing outside this plan's scope. The page is reachable
 * via a "Schedule" row action on `RestaurantManagementView`'s table (see
 * `RestaurantTable`'s `onSchedule` prop); a dedicated restaurant-scoped nav
 * rail is flagged as a follow-up.
 */
export function ScheduleManagementPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !restaurantId) return null;

  return (
    <AdminShellView>
      <ShiftProvider>
        <StaffProvider>
          <ScheduleManagementView restaurantId={restaurantId} />
        </StaffProvider>
      </ShiftProvider>
    </AdminShellView>
  );
}
