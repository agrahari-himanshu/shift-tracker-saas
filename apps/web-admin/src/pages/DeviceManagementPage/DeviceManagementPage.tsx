import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { DeviceManagementProvider } from '../../contexts/DeviceManagementContext';
import { DeviceManagementView } from '../../views/DeviceManagementView';
import { useRequireRole } from '../../hooks/useRequireRole';

/** Route: `/restaurants/:restaurantId/devices` (TDD §9). OWNER/MANAGER-gated. */
export function DeviceManagementPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !restaurantId) return null;

  return (
    <AdminShellView>
      <DeviceManagementProvider>
        <DeviceManagementView restaurantId={restaurantId} />
      </DeviceManagementProvider>
    </AdminShellView>
  );
}
