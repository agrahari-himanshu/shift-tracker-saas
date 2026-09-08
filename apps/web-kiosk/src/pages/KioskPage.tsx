import { DeviceProvider } from '../contexts/DeviceContext';
import { KioskShellView } from '../views/KioskShellView';

/**
 * Route-level (frontend TDD §5) — no `AppShell` (FDD §9.1's kiosk boundary:
 * unauthenticated, single restaurant, single view). Owns only the top-level
 * `DeviceProvider`, same pattern as `TeamManagementPage` wrapping `TeamProvider`
 * — all business logic (which screen to show, the redeem flow) lives in
 * `KioskShellView`/`EnrollmentView`/`useDeviceEnrollment`.
 */
export function KioskPage() {
  return (
    <DeviceProvider>
      <KioskShellView />
    </DeviceProvider>
  );
}
