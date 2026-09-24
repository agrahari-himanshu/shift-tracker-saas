/**
 * Auth service — `web-platform`'s `LoginPage` posts against the same
 * `POST /auth/login` used by `web-admin` (US-F2.1); a non-platform-admin JWT is
 * simply not granted access to any `web-platform` route (route guard checks
 * `user.isPlatformAdmin`, `hooks/useRequirePlatformAdmin.ts`) — there is no
 * separate platform login endpoint.
 */
import type { AuthTokensResponseDto, LoginRequestDto, MfaChallengeRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const authService = {
  login: (body: LoginRequestDto) => httpClient.post<AuthTokensResponseDto>('/auth/login', body),

  /**
   * `POST /auth/mfa/challenge` (TDD §6.8) — second step of a login that came
   * back with `mfaRequired: true`. Authenticated by the challenge token
   * itself, not a bearer session, so it lives here alongside `login` rather
   * than in `mfaService` (mirrors `web-admin`'s `authService`).
   */
  mfaChallenge: (body: MfaChallengeRequestDto) =>
    httpClient.post<AuthTokensResponseDto>('/auth/mfa/challenge', body),
};
