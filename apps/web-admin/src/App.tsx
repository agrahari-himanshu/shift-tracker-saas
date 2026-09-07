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
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
