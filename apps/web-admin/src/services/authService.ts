/**
 * Auth service — the only place `httpClient` (packages/api-client) is called for
 * auth operations. Hooks/Views call these functions, never `httpClient` directly
 * (frontend TDD §2's layering rule).
 */
import type {
  AuthTokensResponseDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  ResetPasswordRequestDto,
  SignupRequestDto,
  VerifyEmailRequestDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const authService = {
  signup: (body: SignupRequestDto) => httpClient.post<AuthTokensResponseDto>('/auth/signup', body),

  login: (body: LoginRequestDto) => httpClient.post<AuthTokensResponseDto>('/auth/login', body),

  refresh: () => httpClient.post<AuthTokensResponseDto>('/auth/refresh'),

  verifyEmail: (body: VerifyEmailRequestDto) => httpClient.post<void>('/auth/verify-email', body),

  /**
   * Not yet in TDD §5's API surface table — flagged for backend-engineer/reviewer.
   * The frontend plan (US-F1.3) requires a resend action on the verification
   * banner; this assumes a `POST /auth/resend-verification` route following the
   * existing `/auth/*` naming convention until the backend contract is confirmed.
   */
  resendVerificationEmail: () => httpClient.post<void>('/auth/resend-verification'),

  forgotPassword: (body: ForgotPasswordRequestDto) => httpClient.post<void>('/auth/forgot-password', body),

  resetPassword: (body: ResetPasswordRequestDto) => httpClient.post<void>('/auth/reset-password', body),
};
