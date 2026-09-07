/**
 * In-memory access-token holder.
 *
 * The admin app's access JWT (TDD §6, 15min TTL) is never persisted to localStorage
 * or a cookie the frontend controls — it lives in memory only, for the lifetime of
 * the tab. This is what `services/apiClient.ts`'s `getAuthToken` reads, and what
 * `AuthContext`/`useAuth` write to on login/signup/refresh/logout. Kept as a plain
 * module (not a React context) because `ApiClient`/`WsClient` are constructed once,
 * outside React, and need a synchronous getter (frontend TDD §11's download-blob
 * pattern relies on this same getter).
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}
