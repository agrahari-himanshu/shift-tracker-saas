import { Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { AppErrorBoundary } from '@shift-tracker/ui';
import { KioskPage } from '@/pages';
import { reportClientError } from '@/services/observabilityService';

export function App() {
  return (
    <AppErrorBoundary
      appName="web-kiosk"
      releaseHash={import.meta.env.VITE_RELEASE_HASH ?? 'dev'}
      onReport={reportClientError}
    >
      <Routes>
        <Route
          index
          element={
            <Suspense fallback={<div>Loading...</div>}>
              <KioskPage />
            </Suspense>
          }
        />
      </Routes>
    </AppErrorBoundary>
  );
}
