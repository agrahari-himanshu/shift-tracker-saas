import { PlatformShellView } from '../../views/PlatformShellView';
import { MfaSettingsView } from '../../views/MfaSettingsView';
import { MfaProvider } from '../../contexts/MfaContext';
import { useRequirePlatformAdmin } from '../../hooks/useRequirePlatformAdmin';

/** Route: `/account/security` (TDD §6.8, FDD §7.1/§3). Platform-admin-only
 * route guard, mirroring every other `web-platform` page. */
export function MfaSettingsPage() {
  const { isAllowed } = useRequirePlatformAdmin();
  if (!isAllowed) return null;

  return (
    <PlatformShellView>
      <MfaProvider>
        <MfaSettingsView />
      </MfaProvider>
    </PlatformShellView>
  );
}
