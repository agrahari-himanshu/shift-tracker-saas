import { Typography } from '@mui/material';
import { useDeviceEnrollment } from '../../hooks/useDeviceEnrollment';
import { EnrollmentView } from '../EnrollmentView';
import { Root } from './KioskShellView.styles';

/**
 * Root view for the kiosk (frontend TDD §5) — the one composed hook this view
 * owns is `useDeviceEnrollment`; it decides between the enrollment flow and the
 * (not-yet-built) main punch screen based on `isEnrolled`. No `AppShell` (FDD
 * §9.1) — the kiosk is single-view, full-bleed, unauthenticated.
 */
export function KioskShellView() {
  const { isEnrolled } = useDeviceEnrollment();

  return (
    <Root>
      {isEnrolled ? (
        <>
          <Typography variant="h1" gutterBottom>
            Shift Tracker Kiosk
          </Typography>
          <Typography variant="body1">Coming soon.</Typography>
        </>
      ) : (
        <EnrollmentView onEnrolled={() => {}} />
      )}
    </Root>
  );
}
