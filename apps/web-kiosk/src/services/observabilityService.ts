/**
 * Client-error reporting service — the only place `httpClient` is called for
 * `POST /client-errors` (backend TDD §14, resolves frontend TDD §10's
 * "Sentry vs. logging-proxy" open item). `packages/ui`'s `AppErrorBoundary`
 * and `installGlobalErrorReporting` accept this as an `onReport` callback
 * prop rather than importing `@shift-tracker/api-client` themselves — see
 * `AppErrorBoundary.tsx`'s doc comment for why.
 *
 * Unauthenticated endpoint by design (errors can happen pre-login), so a
 * failure to report is swallowed here too — never let a broken error report
 * surface as a second, user-visible error. This also matches `web-kiosk`'s
 * own unauthenticated, device-token-gated model (FDD §9.1) — no bearer
 * token/tenant scoping is at stake for this particular call either way.
 */
import type { ClientErrorReport } from '@shift-tracker/ui';
import { httpClient } from './apiClient';

export const reportClientError = async (report: ClientErrorReport): Promise<void> => {
  try {
    await httpClient.post<void>('/client-errors', report);
  } catch {
    // Best-effort — nothing else to do if the logging-proxy itself is unreachable.
  }
};
