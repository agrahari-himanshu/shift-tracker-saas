/**
 * In-memory access-token holder — see `apps/web-admin/src/services/tokenStore.ts`
 * for the full rationale (TDD §6, frontend TDD §11). Each app keeps its own copy
 * rather than sharing one from `packages/ui`/`packages/api-client`, since
 * `web-platform` and `web-admin` are never allowed to share auth state or import
 * each other's app code (FDD §9.1's app boundary).
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}
