import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { AdminShellView } from '../../views/AdminShellView';
import { MfaSettingsView } from '../../views/MfaSettingsView';
import { MfaProvider } from '../../contexts/MfaContext';
import { useAuth } from '../../hooks/useAuth';

/**
 * Route: `/account/security` (TDD §6.8, FDD §7.1/§3). Account-level — any
 * authenticated Owner or Manager (not role-restricted like
 * `useRequireRole`'s OWNER/MANAGER-only screens), since MFA is orthogonal to
 * RBAC (mirrors the backend `MfaController`'s own `JwtAuthGuard`-only gating,
 * deliberately not `TenantGuard`/`RolesGuard`).
 */
export function MfaSettingsPage() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isBootstrapping && !isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isBootstrapping, isAuthenticated, navigate]);

  if (isBootstrapping || !isAuthenticated) return null;

  return (
    <AdminShellView>
      <MfaProvider>
        <MfaSettingsView />
      </MfaProvider>
    </AdminShellView>
  );
}
