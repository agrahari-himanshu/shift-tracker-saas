import { useDeviceEnrollment } from '../../hooks/useDeviceEnrollment';
import { EnrollmentView } from '../EnrollmentView';
import { KioskPunchView } from '../KioskPunchView';
import { Root } from './KioskShellView.styles';

/**
 * Root view for the kiosk (frontend TDD §5) — one composed hook
 * (`useDeviceEnrollment`), deciding enrollment vs. the punch flow. The
 * TDD §17a staff-picker disambiguation (routing between `KioskPunchView` and
 * `StaffPickerView` based on `useTimeTracking().staffMatches`) lives inside
 * `KioskPunchView` itself rather than here — this view was previously also
 * calling `useTimeTracking` just to read `staffMatches` as a sequential
 * routing predicate, a second composed hook that never combined data with
 * the first and duplicated a call `KioskPunchView`/`StaffPickerView` already
 * make themselves via the shared `TimeLogProvider`. No `AppShell` (FDD
 * §9.1) — the kiosk is single-view, full-bleed, unauthenticated.
 */
export function KioskShellView() {
  const { isEnrolled } = useDeviceEnrollment();

  return <Root>{isEnrolled ? <KioskPunchView /> : <EnrollmentView onEnrolled={() => {}} />}</Root>;
}
