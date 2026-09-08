import { useEffect } from 'react';
import { useDeviceEnrollment } from '../../hooks/useDeviceEnrollment';
import { EnrollmentCodeForm } from '../../components/EnrollmentCodeForm';

export interface EnrollmentViewProps {
  /** Fired once redemption succeeds and the device is enrolled. */
  onEnrolled: () => void;
}

/**
 * Composes `EnrollmentCodeForm` around `useDeviceEnrollment`. No local UI state
 * of its own to own here — the form's in-progress text is the pure component's
 * own concern, and `isEnrolled`/`isRedeeming`/`error` are all domain state that
 * live in the composed hook, same split as `TeamManagementView`.
 */
export function EnrollmentView({ onEnrolled }: EnrollmentViewProps) {
  const { isEnrolled, isRedeeming, error, redeem } = useDeviceEnrollment();

  useEffect(() => {
    if (isEnrolled) {
      onEnrolled();
    }
  }, [isEnrolled, onEnrolled]);

  return <EnrollmentCodeForm isSubmitting={isRedeeming} error={error} onSubmit={redeem} />;
}
