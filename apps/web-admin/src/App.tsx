import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { AuthProvider } from '@/contexts/AuthContext';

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

export function App() {
  return (
    <AuthProvider>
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
          <Route path="/companies/:companyId/restaurants" element={<RestaurantManagementPage />} />
          <Route path="/restaurants/:restaurantId/schedule" element={<ScheduleManagementPage />} />
          <Route path="/companies/:companyId/payroll-policy" element={<PayrollPolicySettingsPage />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
