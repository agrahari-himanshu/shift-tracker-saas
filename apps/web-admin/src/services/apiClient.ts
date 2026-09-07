/**
 * API Client service.
 * This is the ONLY layer allowed to import @shift-tracker/api-client.
 * All Views and hooks must call through this module to access the backend.
 *
 * Enforces frontend TDD §2's layering rule: services/ = the single gateway
 * to packages/api-client, keeping domain logic pure and testable.
 */

import { ApiClient, WsClient } from '@shift-tracker/api-client';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const wsUrl = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

// Placeholder: auth token getter will be wired in Phase 1
const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

export const httpClient = new ApiClient({
  baseUrl: apiBaseUrl,
  getAuthToken,
});

export const wsClient = new WsClient({
  url: wsUrl,
  getAuthToken,
});
