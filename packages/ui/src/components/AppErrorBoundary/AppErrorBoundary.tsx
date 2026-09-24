import { Component, ErrorInfo, ReactNode } from 'react';
import { Typography } from '@mui/material';
import { Button } from '../Button';
import { Content, Root } from './AppErrorBoundary.styles';
import { buildClientErrorReport, type ClientErrorReporter } from '../../utils/clientErrorReport';

export interface AppErrorBoundaryProps {
  /** Each app self-identifies — `'web-admin'` | `'web-kiosk'` | `'web-platform'`. */
  appName: string;
  /** Build-time release identifier (e.g. `import.meta.env.VITE_RELEASE_HASH`,
   * read by the *caller*, not this component — see the doc comment below for
   * why). Falls back to `'dev'` when omitted. */
  releaseHash?: string;
  userId?: string;
  companyId?: string;
  /**
   * Sends the built report through the caller's own `services/` layer (the
   * only layer allowed to import `@shift-tracker/api-client`). `packages/ui`
   * has no established pattern for depending on `packages/api-client` or
   * `packages/types` directly (grepped: no existing `packages/ui` component
   * imports either) — introducing one just for this component would create a
   * new cross-package dependency edge that doesn't exist anywhere else in the
   * package, and would blur the "services is the only api-client importer"
   * rule that's currently an apps-level convention, not a packages/ui one.
   * Accepting a reporter function keeps `packages/ui` dependency-free and
   * matches the existing idiom of accepting callback props for side effects
   * (e.g. `ConfirmDialog`'s `onConfirm`/`onCancel`).
   */
  onReport: ClientErrorReporter;
  fallbackTitle?: string;
  fallbackDescription?: string;
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level error boundary mounted once per app, at the Page/router-root
 * layer (frontend TDD §5: "Page... owns the top-level Suspense/error
 * boundary"). Must be a class component — `componentDidCatch` /
 * `getDerivedStateFromError` have no hook equivalent.
 *
 * Catches render-tree errors only. `window.onerror` and unhandled promise
 * rejections are outside React's error-boundary contract entirely and are
 * covered separately by `installGlobalErrorReporting` (see `../../utils`).
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const { appName, releaseHash, userId, companyId, onReport } = this.props;
    const report = buildClientErrorReport({
      message: error.message,
      stack: error.stack ?? info.componentStack ?? undefined,
      appName,
      releaseHash,
      userId,
      companyId,
    });

    // A failed error report must never itself crash the fallback UI.
    Promise.resolve(onReport(report)).catch(() => undefined);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { fallbackTitle = 'Something went wrong', fallbackDescription } = this.props;

    return (
      <Root>
        <Content>
          <Typography variant="h6">{fallbackTitle}</Typography>
          <Typography variant="body2" color="text.secondary">
            {fallbackDescription ?? 'This has been reported. Reloading the page usually resolves it.'}
          </Typography>
          <Button onClick={this.handleReload}>Reload page</Button>
        </Content>
      </Root>
    );
  }
}
