import { useCallback } from 'react';
import type {
  AuthTokensResponseDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  MfaChallengeRequestDto,
  ResetPasswordRequestDto,
  SignupRequestDto,
  VerifyEmailRequestDto,
} from '@shift-tracker/types';
import { useAuthContext } from '../../contexts/AuthContext';
import { authService } from '../../services/authService';
import { attemptSessionRefresh, wsClient } from '../../services/apiClient';
import { setAccessToken } from '../../services/tokenStore';

/**
 * Composed auth hook (frontend TDD §4.2) — owns signup/login/logout orchestration
 * and syncs the in-memory access token (`services/tokenStore.ts`) with
 * `AuthContext`'s state. This is the only place `authService` is called from
 * outside a service module.
 */
export function useAuth() {
  const {
    user,
    setUser,
    memberships,
    setMemberships,
    restaurantAssignments,
    setRestaurantAssignments,
    isLoading,
    setIsLoading,
    isBootstrapping,
    setIsBootstrapping,
    mfaChallengeToken,
    setMfaChallengeToken,
  } = useAuthContext();

  /** Shared by `login`/`challengeMfa` — the "populate session state from a
   * successful `AuthTokensResponseDto`" step, so it exists exactly once
   * (task requirement: challenge success must not duplicate login's logic). */
  const applySession = useCallback(
    (response: AuthTokensResponseDto) => {
      setAccessToken(response.accessToken ?? null);
      setUser(response.user ?? null);
      setMemberships(response.memberships ?? []);
      setRestaurantAssignments(response.restaurantAssignments ?? []);
      wsClient.connect();
    },
    [setUser, setMemberships, setRestaurantAssignments],
  );

  /**
   * Called once, at app mount (see `App.tsx`), to silently restore a
   * session from the httpOnly refresh cookie — the only way a session
   * survives a full page reload, since the access token itself is
   * memory-only (TDD §6). A missing/expired cookie is the normal "not
   * logged in" outcome, not an error: `attemptSessionRefresh` already
   * swallows that and returns `null`.
   */
  const bootstrap = useCallback(async () => {
    try {
      const response = await attemptSessionRefresh();
      if (response) {
        setUser(response.user ?? null);
        setMemberships(response.memberships ?? []);
        setRestaurantAssignments(response.restaurantAssignments ?? []);
        wsClient.connect();
      }
    } finally {
      setIsBootstrapping(false);
    }
  }, [setUser, setMemberships, setRestaurantAssignments, setIsBootstrapping]);

  const signup = useCallback(
    async (body: SignupRequestDto) => {
      setIsLoading(true);
      try {
        const response = await authService.signup(body);
        setAccessToken(response.accessToken);
        setUser(response.user ?? null);
        setMemberships(response.memberships ?? []);
        setRestaurantAssignments(response.restaurantAssignments ?? []);
        wsClient.connect();
        return response;
      } finally {
        setIsLoading(false);
      }
    },
    [setIsLoading, setUser, setMemberships, setRestaurantAssignments],
  );

  const login = useCallback(
    async (body: LoginRequestDto) => {
      setIsLoading(true);
      try {
        const response = await authService.login(body);
        // TDD §6.8 — dual-outcome response: `mfaRequired` means no session
        // fields are populated yet, only a short-lived challenge token. The
        // caller (LoginView) is responsible for switching to the code-entry
        // step; this hook just holds the token until `challengeMfa` resolves.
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
    wsClient.disconnect();
    setAccessToken(null);
    setUser(null);
    setMemberships([]);
    setRestaurantAssignments([]);
  }, [setUser, setMemberships, setRestaurantAssignments]);

  const resendVerificationEmail = useCallback(() => authService.resendVerificationEmail(), []);

  const forgotPassword = useCallback((body: ForgotPasswordRequestDto) => authService.forgotPassword(body), []);

  const resetPassword = useCallback((body: ResetPasswordRequestDto) => authService.resetPassword(body), []);

  const verifyEmail = useCallback((body: VerifyEmailRequestDto) => authService.verifyEmail(body), []);

  return {
    user,
    memberships,
    restaurantAssignments,
    isLoading,
    isBootstrapping,
    isAuthenticated: Boolean(user),
    isEmailVerified: Boolean(user?.emailVerifiedAt),
    mfaChallengeToken,
    isMfaChallengeInProgress: Boolean(mfaChallengeToken),
    bootstrap,
    signup,
    login,
    challengeMfa,
    cancelMfaChallenge,
    logout,
    resendVerificationEmail,
    forgotPassword,
    resetPassword,
    verifyEmail,
  };
}
