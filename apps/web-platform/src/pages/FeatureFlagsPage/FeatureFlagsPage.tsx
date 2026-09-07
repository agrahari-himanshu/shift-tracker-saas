import { useParams } from 'react-router';
import { AppShell } from '@shift-tracker/ui';
import { FeatureFlagProvider } from '../../contexts/FeatureFlagContext';
import { FeatureFlagsView } from '../../views/FeatureFlagsView';
import { useRequirePlatformAdmin } from '../../hooks/useRequirePlatformAdmin';

/** Route: `/companies/:companyId/feature-flags` (US-F2.3). Platform-admin-only. */
export function FeatureFlagsPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequirePlatformAdmin();

  if (!isAllowed || !companyId) return null;

  return (
    <AppShell>
      <FeatureFlagProvider>
        <FeatureFlagsView companyId={companyId} />
      </FeatureFlagProvider>
    </AppShell>
  );
}
