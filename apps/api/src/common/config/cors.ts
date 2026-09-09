/**
 * Shared CORS origin allowlist for the REST layer (`main.ts`) and the WebSocket gateway
 * (`realtime/realtime.gateway.ts`). CORS is only enabled outside production, and only for this
 * explicit localhost allowlist — never a reflected/`origin: true` wildcard, and never enabled at
 * all in production. Keeping one source of the allowlist means the WS handshake can't drift from
 * the REST layer's deliberately narrow policy.
 */
export const DEV_CORS_ORIGINS = [
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
];

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * CORS options for contexts (like `@WebSocketGateway`'s decorator config) that must be
 * evaluated once at module-load time rather than per-request. In production this disables CORS
 * entirely (`origin: false`), matching `main.ts`'s decision not to call `app.enableCors()` at
 * all in production.
 */
export function getStaticCorsOptions(): { origin: string[] | false; credentials: boolean } {
  return {
    origin: isProductionEnv() ? false : DEV_CORS_ORIGINS,
    credentials: true,
  };
}
