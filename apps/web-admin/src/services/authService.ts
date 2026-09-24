/**
 * Auth service — the only place `httpClient` (packages/api-client) is called for
 * auth operations. Hooks/Views call these functions, never `httpClient` directly
 * (frontend TDD §2's layering rule).
 */
import type {
  AuthTokensResponseDto,
  ForgotPasswordRequestDto,
  LoginRequestDto,
  MfaChallengeRequestDto,
  ResetPasswordRequestDto,
  SignupRequestDto,
  VerifyEmailRequestDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const authService = {
  signup: (body: SignupRequestDto) => httpClient.post<AuthTokensResponseDto>('/auth/signup', body),

  login: (body: LoginRequestDto) => httpClient.post<AuthTokensResponseDto>('/auth/login', body),

  /**
   * `POST /auth/mfa/challenge` (TDD §6.8) — the second step of a login that
   * came back with `mfaRequired: true`. Lives here (not `mfaService`) since
   * it's authenticated by the challenge token, not a bearer session, and
   * returns the same `AuthTokensResponseDto` shape every other `/auth/*`
   * call in this service does.
   */
  mfaChallenge: (body: MfaChallengeRequestDto) =>
    httpClient.post<AuthTokensResponseDto>('/auth/mfa/challenge', body),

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
