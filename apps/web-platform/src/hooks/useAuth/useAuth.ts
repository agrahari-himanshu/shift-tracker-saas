import { useCallback } from 'react';
import type { AuthTokensResponseDto, LoginRequestDto, MfaChallengeRequestDto } from '@shift-tracker/types';
import { useAuthContext } from '../../contexts/AuthContext';
import { authService } from '../../services/authService';
import { setAccessToken } from '../../services/tokenStore';

/**
 * Composed auth hook (frontend TDD §4.2), `web-platform`'s copy. US-F2.1: posts
 * to the same `/auth/login` as `web-admin` — the distinction is entirely in the
 * route guard (`useRequirePlatformAdmin`), not a separate endpoint.
 *
 * TDD §6.8 — `login` also handles the dual-outcome MFA response; `challengeMfa`
 * completes it via `POST /auth/mfa/challenge`, reusing the same session
 * population step (`applySession`) as an ordinary login.
 */
export function useAuth() {
  const { user, setUser, isLoading, setIsLoading, mfaChallengeToken, setMfaChallengeToken } = useAuthContext();

  const applySession = useCallback(
    (response: AuthTokensResponseDto) => {
      setAccessToken(response.accessToken ?? null);
      setUser(response.user ?? null);
    },
    [setUser],
  );

  const login = useCallback(
    async (body: LoginRequestDto) => {
      setIsLoading(true);
      try {
        const response = await authService.login(body);
        if (response.mfaRequired) {
          setMfaChallengeToken(response.mfaChallengeToken ?? null);
          return response;
        }
        applySession(response);
        return response;
      } finally {
        setIsLoading(false);
      }
    },
    [setIsLoading, setMfaChallengeToken, applySession],
  );

  const challengeMfa = useCallback(
    async (code: string) => {
      if (!mfaChallengeToken) {
        throw new Error('No MFA challenge in progress.');
      }
      setIsLoading(true);
      try {
        const body: MfaChallengeRequestDto = { mfaChallengeToken, code };
        const response = await authService.mfaChallenge(body);
        applySession(response);
        setMfaChallengeToken(null);
        return response;
      } finally {
        setIsLoading(false);
      }
    },
    [mfaChallengeToken, setIsLoading, applySession, setMfaChallengeToken],
  );

  const cancelMfaChallenge = useCallback(() => {
    setMfaChallengeToken(null);
  }, [setMfaChallengeToken]);

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, [setUser]);

  return {
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    isPlatformAdmin: Boolean(user?.isPlatformAdmin),
    mfaChallengeToken,
    isMfaChallengeInProgress: Boolean(mfaChallengeToken),
    login,
    challengeMfa,
    cancelMfaChallenge,
    logout,
  };
}
