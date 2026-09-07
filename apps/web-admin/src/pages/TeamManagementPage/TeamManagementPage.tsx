import { useParams } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { TeamProvider } from '../../contexts/TeamContext';
import { TeamManagementView } from '../../views/TeamManagementView';
import { useRequireRole } from '../../hooks/useRequireRole';

/** Route: `/companies/:companyId/team` (US-F1.5). OWNER-only route guard. */
export function TeamManagementPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequireRole(['OWNER']);

  if (!isAllowed || !companyId) return null;

  return (
    <AdminShellView>
      <TeamProvider>
        <TeamManagementView companyId={companyId} />
      </TeamProvider>
    </AdminShellView>
  );
}
