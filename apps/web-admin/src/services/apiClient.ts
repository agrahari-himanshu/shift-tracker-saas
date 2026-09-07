/**
 * API Client service.
 * This is the ONLY layer allowed to import @shift-tracker/api-client.
 * All Views and hooks must call through this module to access the backend.
 *
 * Enforces frontend TDD §2's layering rule: services/ = the single gateway
 * to packages/api-client, keeping domain logic pure and testable.
 */

import { ApiClient, WsClient } from '@shift-tracker/api-client';
import { getAccessToken } from './tokenStore';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

// Access token lives in memory only (TDD §6, frontend TDD §11) — never localStorage,
// never a frontend-readable cookie. Refresh happens via the httpOnly refresh cookie.
const getAuthToken = (): string | null => getAccessToken();

export const httpClient = new ApiClient({
  baseUrl: apiBaseUrl,
  getAuthToken,
});

export const wsClient = new WsClient({
  url: wsUrl,
  getAuthToken,
});
