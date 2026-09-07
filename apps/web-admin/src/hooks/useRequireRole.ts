import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import type { CompanyMembershipResponseDto } from '@shift-tracker/types';
import { useAuth } from './useAuth';

/**
 * Route guard (frontend TDD §5) — a Page calls this, not business logic. Redirects
 * to `/login` when the current user has no membership with one of the required
 * roles. OWNER-only this phase (plan §1) — role set will grow once `MANAGER`
 * exercises a `restaurantId`-scoped check in Phase 2.
 */
export function useRequireRole(requiredRoles: CompanyMembershipResponseDto['role'][]) {
  const { isAuthenticated, memberships } = useAuth();
  const navigate = useNavigate();

  const isAllowed = isAuthenticated && memberships.some((m) => requiredRoles.includes(m.role));

  useEffect(() => {
    if (!isAllowed) {
      navigate('/login', { replace: true });
    }
  }, [isAllowed, navigate]);

  return { isAllowed };
}
