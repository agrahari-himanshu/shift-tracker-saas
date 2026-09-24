/**
 * Shared shape/plumbing for the frontend logging-proxy (frontend TDD §10
 * revision note, 2026-09-24). Structurally matches `ClientErrorReportDto`
 * in `packages/types` (backend TDD §14 — `POST /client-errors`, unauthenticated,
 * log-only correlation fields) — kept as a local structural type rather than an
 * import because `packages/ui` has no established pattern for depending on
 * `packages/types` or `packages/api-client` (see `AppErrorBoundary.tsx`'s
 * doc comment for the full reasoning). A field rename in the real DTO is at
 * minimum a type mismatch here, same tradeoff already accepted for zod forms
 * in frontend TDD §9.
 *
 * Used by both `AppErrorBoundary` (React render-tree errors, via
 * `componentDidCatch`) and `installGlobalErrorReporting` (everything React
 * error boundaries don't catch: `window.onerror` / unhandled promise
 * rejections) so the two paths build an identical payload.
 */
export interface ClientErrorReport {
  message: string;
  stack?: string;
  url: string;
  userAgent: string;
  appName: string;
  releaseHash: string;
  userId?: string;
  companyId?: string;
}

/** Sends a built report through the caller's own service layer. Each app's
 * `services/` module (the only layer allowed to import `@shift-tracker/api-client`,
 * per frontend TDD §2) supplies this — `packages/ui` never imports the API
 * client itself. Errors thrown by the reporter are swallowed by callers
 * (`AppErrorBoundary`, `installGlobalErrorReporting`) so a failed error
 * report never itself crashes the app.
 */
export type ClientErrorReporter = (report: ClientErrorReport) => void | Promise<void>;

export interface BuildClientErrorReportInput {
  message: string;
  stack?: string;
  appName: string;
  releaseHash?: string;
  userId?: string;
  companyId?: string;
}

/**
 * Builds the full report payload, filling in the fields the caller can't
 * reasonably pass itself: `url`/`userAgent` are read live from the browser,
 * and `releaseHash` falls back to `'dev'` when the caller has no build-time
 * release identifier wired up yet.
 */
export function buildClientErrorReport({
  message,
  stack,
  appName,
  releaseHash,
  userId,
  companyId,
}: BuildClientErrorReportInput): ClientErrorReport {
  return {
    message,
    stack,
    url: window.location.href,
    userAgent: navigator.userAgent,
    appName,
    releaseHash: releaseHash ?? 'dev',
    userId,
    companyId,
  };
}
