import { useCallback } from 'react';
import type {
  ForgotPasswordRequestDto,
  LoginRequestDto,
  ResetPasswordRequestDto,
  SignupRequestDto,
  VerifyEmailRequestDto,
} from '@shift-tracker/types';
import { useAuthContext } from '../contexts/AuthContext';
import { authService } from '../services/authService';
import { attemptSessionRefresh, wsClient } from '../services/apiClient';
import { setAccessToken } from '../services/tokenStore';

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
  } = useAuthContext();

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
    bootstrap,
    signup,
    login,
    logout,
    resendVerificationEmail,
    forgotPassword,
    resetPassword,
    verifyEmail,
  };
}
