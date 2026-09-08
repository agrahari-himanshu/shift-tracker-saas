import { CompanyProvider } from '../../contexts/CompanyContext';
import { CompaniesView } from '../../views/CompaniesView';
import { PlatformShellView } from '../../views/PlatformShellView';
import { useRequirePlatformAdmin } from '../../hooks/useRequirePlatformAdmin';

/** Route: `/` (US-F2.2). Platform-admin-only route guard. */
export function CompaniesPage() {
  const { isAllowed } = useRequirePlatformAdmin();
  if (!isAllowed) return null;

  return (
    <PlatformShellView>
      <CompanyProvider>
        <CompaniesView />
      </CompanyProvider>
    </PlatformShellView>
  );
}
