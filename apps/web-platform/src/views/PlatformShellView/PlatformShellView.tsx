import { ReactNode, useCallback, useMemo } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { AppShell, AppHeader, Button, NavLinkItem } from '@shift-tracker/ui';
import type { AppHeaderNavItem } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';

export interface PlatformShellViewProps {
  children: ReactNode;
}

/**
 * Wraps every `web-platform` Page's `AppShell` with the top nav
 * (`AppHeader`, packages/ui) — analogous to `web-admin`'s `AdminShellView`.
 * `AppShell`/`AppHeader` stay context-free; router/auth reads happen here,
 * one layer up (frontend TDD §5).
 */
export function PlatformShellView({ children }: PlatformShellViewProps) {
  const { isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = useMemo<AppHeaderNavItem[]>(
    () => [
      { key: 'companies', label: 'Companies', href: '/', isActive: location.pathname === '/' },
      { key: 'audit-log', label: 'Audit Log', href: '/audit-log', isActive: location.pathname === '/audit-log' },
      // Account security (MFA, TDD §6.8) — access-symmetry (FDD §7.4) means
      // it needs to be as discoverable as any other nav item.
      {
        key: 'security',
        label: 'Security',
        href: '/account/security',
        isActive: location.pathname === '/account/security',
      },
    ],
    [location.pathname],
  );

  const renderNavItem = useCallback(
    (item: AppHeaderNavItem) => (
      <NavLinkItem
        key={item.key}
        component={RouterLink}
        to={item.href}
        $isActive={item.isActive}
        aria-current={item.isActive ? 'page' : undefined}
      >
        {item.label}
      </NavLinkItem>
    ),
    [],
  );

  const handleLogout = useCallback(() => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  return (
    <AppShell
      header={
        isAuthenticated ? (
          <AppHeader
            title="Shift Tracker Platform"
            navItems={navItems}
            renderNavItem={renderNavItem}
            onBack={location.pathname !== '/' ? () => navigate(-1) : undefined}
            actions={
              <Button variant="text" onClick={handleLogout}>
                Logout
              </Button>
            }
          />
        ) : undefined
      }
    >
      {children}
    </AppShell>
  );
}
