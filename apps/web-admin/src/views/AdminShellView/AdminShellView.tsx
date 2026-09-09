import { ReactNode, useCallback, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { AppShell, AppHeader, Button, NavLinkItem, ToastHost } from '@shift-tracker/ui';
import type { AppHeaderNavItem } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { VerificationBanner } from '../../components/VerificationBanner';

export interface AdminShellViewProps {
  children: ReactNode;
}

/**
 * Wraps every `web-admin` Page's `AppShell`: renders the top nav
 * (`AppHeader`, packages/ui) and the email-verification banner (US-F1.3)
 * when `user.emailVerifiedAt` is null. This is the "read auth/router state
 * at the View layer, not inside a pure component" seam called for by the
 * pure-component invariant — `AppShell`/`AppHeader` themselves stay
 * context-free; `companyId` is resolved here from `useAuth().memberships`,
 * never hardcoded or guessed.
 */
export function AdminShellView({ children }: AdminShellViewProps) {
  const { isAuthenticated, isEmailVerified, memberships, resendVerificationEmail, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSending, setIsSending] = useState(false);
  const [justSent, setJustSent] = useState(false);

  const companyId = memberships[0]?.companyId;

  const navItems = useMemo<AppHeaderNavItem[]>(() => {
    const items: AppHeaderNavItem[] = [
      { key: 'dashboard', label: 'Dashboard', href: '/', isActive: location.pathname === '/' },
    ];
    if (companyId) {
      items.push(
        {
          key: 'team',
          label: 'Team',
          href: `/companies/${companyId}/team`,
          isActive: location.pathname === `/companies/${companyId}/team`,
        },
        {
          key: 'restaurants',
          label: 'Restaurants',
          href: `/companies/${companyId}/restaurants`,
          isActive: location.pathname === `/companies/${companyId}/restaurants`,
        },
        {
          key: 'payroll-policy',
          label: 'Payroll Policy',
          href: `/companies/${companyId}/payroll-policy`,
          isActive: location.pathname === `/companies/${companyId}/payroll-policy`,
        },
      );
    }
    return items;
  }, [companyId, location.pathname]);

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

  const handleResend = useCallback(async () => {
    setIsSending(true);
    try {
      await resendVerificationEmail();
      setJustSent(true);
    } finally {
      setIsSending(false);
    }
  }, [resendVerificationEmail]);

  return (
    <>
      <AppShell
        header={
          isAuthenticated ? (
            <AppHeader
              title="Shift Tracker"
              navItems={navItems}
              renderNavItem={renderNavItem}
              actions={
                <Button variant="text" onClick={handleLogout}>
                  Logout
                </Button>
              }
            />
          ) : undefined
        }
      >
        {isAuthenticated && !isEmailVerified ? (
          <VerificationBanner isSending={isSending} justSent={justSent} onResend={handleResend} />
        ) : null}
        {children}
      </AppShell>
      <ToastHost />
    </>
  );
}
