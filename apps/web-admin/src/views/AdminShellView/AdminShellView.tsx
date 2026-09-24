import { ReactNode, useCallback, useMemo, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { AppShell, AppHeader, Button, NavLinkItem, ToastHost } from '@shift-tracker/ui';
import type { AppHeaderNavItem } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { useDunningStatus } from '../../hooks/useDunningStatus';
import { VerificationBanner } from '../../components/VerificationBanner';
import { DunningBanner } from '../../components/DunningBanner';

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
  const { isAuthenticated, isEmailVerified, memberships, restaurantAssignments, resendVerificationEmail, logout } =
    useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSending, setIsSending] = useState(false);
  const [justSent, setJustSent] = useState(false);

  const ownerMembership = memberships.find((membership) => membership.role === 'OWNER');
  const companyId = ownerMembership?.companyId ?? memberships[0]?.companyId;

  const isOwner = isAuthenticated && Boolean(ownerMembership);
  const { dunningStatus } = useDunningStatus(isOwner);

  // Title-priority logic: OWNER membership's companyName takes precedence
  // (a MANAGER also has a CompanyMembership row per the invite-accept
  // transaction, so "has a membership" alone can't distinguish the two —
  // see AuthRestaurantAssignmentDto's doc comment in packages/types).
  const title = ownerMembership
    ? ownerMembership.companyName
    : restaurantAssignments[0]
      ? restaurantAssignments[0].restaurantName
      : memberships[0]
        ? memberships[0].companyName
        : 'Shift Tracker';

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
        {
          key: 'billing',
          label: 'Billing',
          href: '/billing',
          isActive: location.pathname === '/billing',
        },
      );
    }
    // Account security (MFA, TDD §6.8) is available to any authenticated
    // user regardless of `companyId` resolution — access-symmetry (FDD §7.4)
    // means it needs to be as easy to find as any other nav item, not tucked
    // behind a company-scoped section.
    items.push({
      key: 'security',
      label: 'Security',
      href: '/account/security',
      isActive: location.pathname === '/account/security',
    });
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
              title={title}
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
        {isAuthenticated && !isEmailVerified ? (
          <VerificationBanner isSending={isSending} justSent={justSent} onResend={handleResend} />
        ) : null}
        <DunningBanner isVisible={dunningStatus === 'PAST_DUE'} />
        {children}
      </AppShell>
      <ToastHost />
    </>
  );
}
