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
import { setAccessToken } from '../services/tokenStore';

/**
 * Composed auth hook (frontend TDD §4.2) — owns signup/login/logout orchestration
 * and syncs the in-memory access token (`services/tokenStore.ts`) with
 * `AuthContext`'s state. This is the only place `authService` is called from
 * outside a service module.
 */
export function useAuth() {
  const { user, setUser, memberships, setMemberships, isLoading, setIsLoading } = useAuthContext();

  const signup = useCallback(
    async (body: SignupRequestDto) => {
      setIsLoading(true);
      try {
        const response = await authService.signup(body);
        setAccessToken(response.accessToken);
        setUser(response.user ?? null);
        setMemberships(response.memberships ?? []);
        return response;
      } finally {
        setIsLoading(false);
      }
    },
    [setIsLoading, setUser, setMemberships],
  );

  const login = useCallback(
    async (body: LoginRequestDto) => {
      setIsLoading(true);
      try {
        const response = await authService.login(body);
        setAccessToken(response.accessToken);
        setUser(response.user ?? null);
        setMemberships(response.memberships ?? []);
        return response;
      } finally {
        setIsLoading(false);
      }
    },
    [setIsLoading, setUser, setMemberships],
  );

  const logout = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setMemberships([]);
  }, [setUser, setMemberships]);

  const resendVerificationEmail = useCallback(() => authService.resendVerificationEmail(), []);

  const forgotPassword = useCallback((body: ForgotPasswordRequestDto) => authService.forgotPassword(body), []);

  const resetPassword = useCallback((body: ResetPasswordRequestDto) => authService.resetPassword(body), []);

  const verifyEmail = useCallback((body: VerifyEmailRequestDto) => authService.verifyEmail(body), []);

  return {
    user,
    memberships,
    isLoading,
    isAuthenticated: Boolean(user),
    isEmailVerified: Boolean(user?.emailVerifiedAt),
    signup,
    login,
    logout,
    resendVerificationEmail,
    forgotPassword,
    resetPassword,
    verifyEmail,
  };
}
