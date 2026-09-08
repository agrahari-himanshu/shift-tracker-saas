import { AdminShellView } from '../../views/AdminShellView';
import { RestaurantProvider } from '../../contexts/RestaurantContext';
import { RestaurantManagementView } from '../../views/RestaurantManagementView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/companies/:companyId/restaurants` (path kept per the plan, for URL
 * consistency with `/companies/:companyId/team`). OWNER-only route guard.
 * `companyId` itself is not read/passed on — `restaurantService` resolves the
 * tenant server-side from the JWT (see `restaurantService.ts`'s deviation
 * note), so there's nothing here for a Page-level "no business logic" check
 * to do beyond the route guard.
 */
export function RestaurantManagementPage() {
  const { isAllowed } = useRequireRole(['OWNER']);

  if (!isAllowed) return null;

  return (
    <AdminShellView>
      <RestaurantProvider>
        <RestaurantManagementView />
      </RestaurantProvider>
    </AdminShellView>
  );
}
