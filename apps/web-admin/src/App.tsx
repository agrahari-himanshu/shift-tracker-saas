import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Routes, Route } from 'react-router';
import { AppErrorBoundary } from '@shift-tracker/ui';
import { AuthProvider } from '@/contexts/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import { reportClientError } from '@/services/observabilityService';

// Route-based code splitting (frontend TDD §7.3) — every Page is its own lazy
// chunk; the Suspense boundary lives here, once, at the router level.
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const SignupPage = lazy(() => import('@/pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() =>
  import('@/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('@/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const TeamManagementPage = lazy(() =>
  import('@/pages/TeamManagementPage').then((m) => ({ default: m.TeamManagementPage })),
);
const DeviceManagementPage = lazy(() =>
  import('@/pages/DeviceManagementPage').then((m) => ({ default: m.DeviceManagementPage })),
);
const StaffManagementPage = lazy(() =>
  import('@/pages/StaffManagementPage').then((m) => ({ default: m.StaffManagementPage })),
);
const RestaurantManagementPage = lazy(() =>
  import('@/pages/RestaurantManagementPage').then((m) => ({ default: m.RestaurantManagementPage })),
);
const ScheduleManagementPage = lazy(() =>
  import('@/pages/ScheduleManagementPage').then((m) => ({ default: m.ScheduleManagementPage })),
);
const PayrollPolicySettingsPage = lazy(() =>
  import('@/pages/PayrollPolicySettingsPage').then((m) => ({ default: m.PayrollPolicySettingsPage })),
);
const PayrollReportPage = lazy(() =>
  import('@/pages/PayrollReportPage').then((m) => ({ default: m.PayrollReportPage })),
);
const DashboardSummaryPage = lazy(() =>
  import('@/pages/DashboardSummaryPage').then((m) => ({ default: m.DashboardSummaryPage })),
);
const TimeLogsEditorPage = lazy(() =>
  import('@/pages/TimeLogsEditorPage').then((m) => ({ default: m.TimeLogsEditorPage })),
);
const BillingSettingsPage = lazy(() =>
  import('@/pages/BillingSettingsPage').then((m) => ({ default: m.BillingSettingsPage })),
);
const MfaSettingsPage = lazy(() =>
  import('@/pages/MfaSettingsPage').then((m) => ({ default: m.MfaSettingsPage })),
);

/**
 * Runs the one-time silent-refresh bootstrap (`useAuth().bootstrap`) before
 * any route renders, so a route guard (`useRequireRole`) never sees the
 * pre-bootstrap "no user yet" state and redirects to /login out from under
 * a session that the httpOnly refresh cookie could have restored.
 */
function AuthBootstrap({ children }: { children: ReactNode }) {
  const { bootstrap, isBootstrapping } = useAuth();

  useEffect(() => {
    bootstrap();
    // Intentionally run once on mount only — bootstrap() reads no props/state
    // that would need this effect to re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isBootstrapping) return null;
  return <>{children}</>;
}

export function App() {
  return (
    <AppErrorBoundary
      appName="web-admin"
      releaseHash={import.meta.env.VITE_RELEASE_HASH ?? 'dev'}
      onReport={reportClientError}
    >
      <AuthProvider>
        <AuthBootstrap>
          <Suspense fallback={<div>Loading...</div>}>
            <Routes>
              <Route index element={<DashboardPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/companies/:companyId/team" element={<TeamManagementPage />} />
              <Route path="/restaurants/:restaurantId/devices" element={<DeviceManagementPage />} />
              <Route path="/restaurants/:restaurantId/staff" element={<StaffManagementPage />} />
              <Route path="/restaurants/:restaurantId/timelogs" element={<TimeLogsEditorPage />} />
              <Route path="/companies/:companyId/restaurants" element={<RestaurantManagementPage />} />
              <Route path="/restaurants/:restaurantId/schedule" element={<ScheduleManagementPage />} />
              <Route path="/companies/:companyId/payroll-policy" element={<PayrollPolicySettingsPage />} />
              <Route path="/restaurants/:restaurantId/reports/payroll" element={<PayrollReportPage />} />
              <Route path="/companies/:companyId/reports/dashboard" element={<DashboardSummaryPage />} />
              <Route path="/billing" element={<BillingSettingsPage />} />
              <Route path="/account/security" element={<MfaSettingsPage />} />
            </Routes>
          </Suspense>
        </AuthBootstrap>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
