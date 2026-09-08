/**
 * API Client service.
 * This is the ONLY layer allowed to import @shift-tracker/api-client.
 * All Views and hooks must call through this module to access the backend.
 *
 * Enforces frontend TDD §2's layering rule: services/ = the single gateway
 * to packages/api-client, keeping domain logic pure and testable.
 */

import { ApiClient, WsClient } from '@shift-tracker/api-client';
import { deviceTokenStore } from './deviceTokenStore';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

// The kiosk's only credential is its enrolled device token (TDD §9) — persisted
// via `deviceTokenStore`, never the placeholder `authToken` key web-admin uses.
const getAuthToken = (): string | null => deviceTokenStore.getToken();

export const httpClient = new ApiClient({
  baseUrl: apiBaseUrl,
  getAuthToken,
});

export const wsClient = new WsClient({
  url: wsUrl,
  getAuthToken,
});
