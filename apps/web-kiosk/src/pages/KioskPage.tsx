import { DeviceProvider } from '../contexts/DeviceContext';
import { TimeLogProvider } from '../contexts/TimeLogContext';
import { KioskShellView } from '../views/KioskShellView';

/**
 * Route-level (frontend TDD §5) — no `AppShell` (FDD §9.1's kiosk boundary:
 * unauthenticated, single restaurant, single view). Owns only the top-level
 * providers (`DeviceProvider`, `TimeLogProvider`), same pattern as
 * `TeamManagementPage` wrapping `TeamProvider` — all business logic (which
 * screen to show, the redeem flow, the punch flow) lives in
 * `KioskShellView`/`EnrollmentView`/`KioskPunchView`/`useDeviceEnrollment`/
 * `useTimeTracking`.
 */
export function KioskPage() {
  return (
    <DeviceProvider>
      <TimeLogProvider>
        <KioskShellView />
      </TimeLogProvider>
    </DeviceProvider>
  );
}
