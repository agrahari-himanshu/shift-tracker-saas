import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { StaffProvider } from '../../contexts/StaffContext';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { TimeLogsEditorView } from '../../views/TimeLogsEditorView';
import { useRequireRole } from '../../hooks/useRequireRole';

/**
 * Route: `/restaurants/:restaurantId/timelogs`. OWNER/MANAGER route guard, same
 * pattern as `StaffManagementPage`/`ScheduleManagementPage` — restaurant-level
 * MANAGER access is still enforced server-side regardless (`TimeLogsController`'s
 * tenant/restaurant scoping), this is a defense-in-depth gap only.
 */
export function TimeLogsEditorPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const { isAllowed } = useRequireRole(['OWNER', 'MANAGER']);

  if (!isAllowed || !restaurantId) return null;

  return (
    <AdminShellView>
      <StaffProvider>
        <TimeLogProvider>
          <TimeLogsEditorView restaurantId={restaurantId} />
        </TimeLogProvider>
      </StaffProvider>
    </AdminShellView>
  );
}
