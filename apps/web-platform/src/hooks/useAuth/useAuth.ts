import { useCallback } from 'react';
import type { LoginRequestDto } from '@shift-tracker/types';
import { useAuthContext } from '../../contexts/AuthContext';
import { authService } from '../../services/authService';
import { setAccessToken } from '../../services/tokenStore';

/**
 * Composed auth hook (frontend TDD §4.2), `web-platform`'s copy. US-F2.1: posts
 * to the same `/auth/login` as `web-admin` — the distinction is entirely in the
 * route guard (`useRequirePlatformAdmin`), not a separate endpoint.
 */
export function useAuth() {
  const { user, setUser, isLoading, setIsLoading } = useAuthContext();

  const login = useCallback(
    async (body: LoginRequestDto) => {
      setIsLoading(true);
      try {
        const response = await authService.login(body);
        setAccessToken(response.accessToken);
        setUser(response.user ?? null);
        return response;
      } finally {
        setIsLoading(false);
      }
    },
    [setIsLoading, setUser],
  );

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, [setUser]);

  return {
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    isPlatformAdmin: Boolean(user?.isPlatformAdmin),
    login,
    logout,
  };
}
