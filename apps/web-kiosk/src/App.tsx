import { Suspense } from 'react';
import { Routes, Route } from 'react-router';
import { KioskPage } from '@/pages';

export function App() {
  return (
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
  );
}
