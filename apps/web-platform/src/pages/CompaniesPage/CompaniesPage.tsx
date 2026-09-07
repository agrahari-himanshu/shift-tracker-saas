import { AppShell } from '@shift-tracker/ui';
import { CompanyProvider } from '../../contexts/CompanyContext';
import { CompaniesView } from '../../views/CompaniesView';
import { useRequirePlatformAdmin } from '../../hooks/useRequirePlatformAdmin';

/** Route: `/` (US-F2.2). Platform-admin-only route guard. */
export function CompaniesPage() {
  const { isAllowed } = useRequirePlatformAdmin();
  if (!isAllowed) return null;

  return (
    <AppShell>
      <CompanyProvider>
        <CompaniesView />
      </CompanyProvider>
    </AppShell>
  );
}
