import { buildClientErrorReport, type ClientErrorReporter } from './clientErrorReport';

export interface InstallGlobalErrorReportingOptions {
  appName: string;
  releaseHash?: string;
  userId?: string;
  companyId?: string;
  onReport: ClientErrorReporter;
}

/**
 * Registers `window.onerror` and an `unhandledrejection` listener OUTSIDE the
 * React tree — `AppErrorBoundary` only catches errors thrown during React's
 * render (`componentDidCatch`'s contract), so anything async (a rejected
 * promise nobody awaited, an event-handler throw) never reaches it. This is
 * the mechanism that covers that gap, per frontend TDD §10's now-resolved
 * "Sentry vs. logging-proxy" open item.
 *
 * Call once, in each app's `main.tsx`, before `ReactDOM.createRoot(...).render(...)`.
 * Returns an uninstall function (mainly for tests).
 */
export function installGlobalErrorReporting({
  appName,
  releaseHash,
  userId,
  companyId,
  onReport,
}: InstallGlobalErrorReportingOptions): () => void {
  const report = (message: string, stack?: string): void => {
    const payload = buildClientErrorReport({ message, stack, appName, releaseHash, userId, companyId });
    Promise.resolve(onReport(payload)).catch(() => undefined);
  };

  const handleError = (event: ErrorEvent): void => {
    report(event.message, event.error?.stack);
  };

  const handleUnhandledRejection = (event: PromiseRejectionEvent): void => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error ? reason.stack : undefined;
    report(message, stack);
  };

  window.addEventListener('error', handleError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  return () => {
    window.removeEventListener('error', handleError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  };
}
