import { Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { DashboardPage } from '@/pages';

export function App() {
  return (
    <Routes>
      <Route
        index
        element={
          <Suspense fallback={<div>Loading...</div>}>
            <DashboardPage />
          </Suspense>
        }
      />
    </Routes>
  );
}
