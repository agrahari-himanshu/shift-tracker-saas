import { AuditLogProvider } from '../../contexts/AuditLogContext';
import { AuditLogViewerView } from '../../views/AuditLogViewerView';
import { PlatformShellView } from '../../views/PlatformShellView';
import { useRequirePlatformAdmin } from '../../hooks/useRequirePlatformAdmin';

/** Route: `/audit-log`. Platform-admin-only route guard. */
export function AuditLogPage() {
  const { isAllowed } = useRequirePlatformAdmin();
  if (!isAllowed) return null;

  return (
    <PlatformShellView>
      <AuditLogProvider>
        <AuditLogViewerView />
      </AuditLogProvider>
    </PlatformShellView>
  );
}
