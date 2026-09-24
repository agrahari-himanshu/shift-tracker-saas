import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { AppErrorBoundary } from '@shift-tracker/ui';
import { AuthProvider } from '@/contexts/AuthContext';
import { reportClientError } from '@/services/observabilityService';

// Route-based code splitting (frontend TDD §7.3) — every Page is its own lazy
// chunk; the Suspense boundary lives here, once, at the router level.
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const CompaniesPage = lazy(() => import('@/pages/CompaniesPage').then((m) => ({ default: m.CompaniesPage })));
const FeatureFlagsPage = lazy(() =>
  import('@/pages/FeatureFlagsPage').then((m) => ({ default: m.FeatureFlagsPage })),
);
const AuditLogPage = lazy(() => import('@/pages/AuditLogPage').then((m) => ({ default: m.AuditLogPage })));
const MfaSettingsPage = lazy(() =>
  import('@/pages/MfaSettingsPage').then((m) => ({ default: m.MfaSettingsPage })),
);

export function App() {
  return (
    <AppErrorBoundary
      appName="web-platform"
      releaseHash={import.meta.env.VITE_RELEASE_HASH ?? 'dev'}
      onReport={reportClientError}
    >
      <AuthProvider>
        <Suspense fallback={<div>Loading...</div>}>
          <Routes>
            <Route index element={<CompaniesPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/companies/:companyId/feature-flags" element={<FeatureFlagsPage />} />
            <Route path="/audit-log" element={<AuditLogPage />} />
            <Route path="/account/security" element={<MfaSettingsPage />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
