import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../useAuth';

/**
 * Route guard (frontend TDD §5) — this app is never reachable by Company
 * users (US-F2.1): a non-platform-admin JWT (Owner/Manager, from the same
 * `/auth/login`) simply doesn't pass this check, redirecting to `/login`.
 */
export function useRequirePlatformAdmin() {
  const { isPlatformAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isPlatformAdmin) {
      navigate('/login', { replace: true });
    }
  }, [isPlatformAdmin, navigate]);

  return { isAllowed: isPlatformAdmin };
}
