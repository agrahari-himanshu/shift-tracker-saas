/**
 * Auth service — `web-platform`'s `LoginPage` posts against the same
 * `POST /auth/login` used by `web-admin` (US-F2.1); a non-platform-admin JWT is
 * simply not granted access to any `web-platform` route (route guard checks
 * `user.isPlatformAdmin`, `hooks/useRequirePlatformAdmin.ts`) — there is no
 * separate platform login endpoint.
 */
import type { AuthTokensResponseDto, LoginRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const authService = {
  login: (body: LoginRequestDto) => httpClient.post<AuthTokensResponseDto>('/auth/login', body),
};
