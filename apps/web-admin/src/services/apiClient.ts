/**
 * API Client service.
 * This is the ONLY layer allowed to import @shift-tracker/api-client.
 * All Views and hooks must call through this module to access the backend.
 *
 * Enforces frontend TDD §2's layering rule: services/ = the single gateway
 * to packages/api-client, keeping domain logic pure and testable.
 */

import { ApiClient, WsClient } from '@shift-tracker/api-client';
import type { AuthTokensResponseDto } from '@shift-tracker/types';
import { getAccessToken, setAccessToken } from './tokenStore';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

// Access token lives in memory only (TDD §6, frontend TDD §11) — never localStorage,
// never a frontend-readable cookie. Refresh happens via the httpOnly refresh cookie.
const getAuthToken = (): string | null => getAccessToken();

// A separate, un-wired client for the refresh call itself — it must never
// carry `onUnauthorized`. `httpClient` below points its own `onUnauthorized`
// at `refreshAccessToken`, so if the refresh call went through `httpClient`
// and itself 401'd (no/expired refresh cookie — the common first-visit
// case), it would recursively await its own in-flight retry and hang forever.
const refreshClient = new ApiClient({ baseUrl: apiBaseUrl, getAuthToken });

/**
 * Calls `POST /auth/refresh` via the httpOnly refresh cookie. Returns the
 * full response (including `user`/`memberships`) on success so both the
 * app-bootstrap flow (`useAuth().bootstrap`) and the 401-retry hook below
 * can share one implementation, or `null` if the refresh cookie is
 * missing/expired — the normal "not actually logged in" outcome, not
 * logged as an error.
 */
export const attemptSessionRefresh = async (): Promise<AuthTokensResponseDto | null> => {
  try {
    const response = await refreshClient.post<AuthTokensResponseDto>('/auth/refresh');
    // `accessToken` is optional on `AuthTokensResponseDto` since TDD §6.8 added the
    // `mfaRequired` dual-outcome shape, but `/auth/refresh` never carries an MFA
    // challenge — it's always the full-session outcome when this call succeeds.
    setAccessToken(response.accessToken ?? null);
    return response;
  } catch {
    setAccessToken(null);
    return null;
  }
};

/**
 * On any 401, attempt one silent refresh via the httpOnly refresh cookie
 * before giving up. Any failure here (expired/missing refresh cookie) means
 * the session really is over — the original 401 propagates so the caller's
 * existing error handling runs.
 */
const refreshAccessToken = async (): Promise<boolean> => (await attemptSessionRefresh()) !== null;

export const httpClient = new ApiClient({
  baseUrl: apiBaseUrl,
  getAuthToken,
  onUnauthorized: refreshAccessToken,
});

export const wsClient = new WsClient({
  url: wsUrl,
  getAuthToken,
});
