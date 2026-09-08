import { useParams } from 'react-router';
import { FeatureFlagProvider } from '../../contexts/FeatureFlagContext';
import { FeatureFlagsView } from '../../views/FeatureFlagsView';
import { PlatformShellView } from '../../views/PlatformShellView';
import { useRequirePlatformAdmin } from '../../hooks/useRequirePlatformAdmin';

/** Route: `/companies/:companyId/feature-flags` (US-F2.3). Platform-admin-only. */
export function FeatureFlagsPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { isAllowed } = useRequirePlatformAdmin();

  if (!isAllowed || !companyId) return null;

  return (
    <PlatformShellView>
      <FeatureFlagProvider>
        <FeatureFlagsView companyId={companyId} />
      </FeatureFlagProvider>
    </PlatformShellView>
  );
}
