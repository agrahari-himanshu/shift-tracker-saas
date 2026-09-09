import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { StaffProvider } from '../../contexts/StaffContext';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { StaffManagementView } from '../../views/StaffManagementView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/restaurants/:restaurantId/staff`. OWNER/MANAGER route guard.
 *
 * Deviation from the plan: `useRequireRole` doesn't yet accept a
 * `restaurantId` param to scope the MANAGER check to that specific
 * restaurant (it currently only checks the caller's company-level
 * `CompanyMembershipResponseDto.role`) — extending its signature is outside
 * this plan's scope (it would touch `AuthContext`/`CompanyMembershipResponseDto`,
 * which this plan does not own). Restaurant-level MANAGER access is still
 * enforced server-side (`StaffController`'s `assertManagerAccessToRestaurant`,
 * 404 on cross-restaurant access), so this is a defense-in-depth gap only,
 * not a security gap.
 */
export function StaffManagementPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !restaurantId) return null;

  return (
    <AdminShellView>
      <StaffProvider>
        <TimeLogProvider>
          <StaffManagementView restaurantId={restaurantId} />
        </TimeLogProvider>
      </StaffProvider>
    </AdminShellView>
  );
}
