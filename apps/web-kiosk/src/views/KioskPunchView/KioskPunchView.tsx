import { useCallback, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, useElapsedTime } from '@shift-tracker/ui';
import { PinPad } from '../../components/PinPad';
import { ClockActionButton } from '../../components/ClockActionButton';
import { ActiveShiftPanel } from '../../components/ActiveShiftPanel';
import { useTimeTracking } from '../../hooks/useTimeTracking';
import { StaffPickerView } from '../StaffPickerView';
import { ErrorText, Root } from './KioskPunchView.styles';

const PIN_LENGTH = 4;

/**
 * The kiosk's main punch screen (frontend TDD §2's `KioskPunchView`). One
 * composed hook (`useTimeTracking`); the entered-PIN digits are local UI
 * state this View owns (same split `EnrollmentCodeForm`'s in-progress text
 * uses one layer down, except here it's the View's state since the pure
 * `PinPad` holds none of its own, per §3.3).
 *
 * Also owns the TDD §17a staff-picker branch: when a PIN matches more than
 * one staff member, this renders `StaffPickerView` instead of the PIN/punch
 * UI. This used to live one level up in `KioskShellView`, which called both
 * `useDeviceEnrollment` and `useTimeTracking` just to read `staffMatches` as
 * a sequential routing predicate — a second composed hook that never
 * combined data with the first, and `KioskPunchView`/`StaffPickerView`
 * already call `useTimeTracking` themselves via the shared `TimeLogProvider`
 * (frontend TDD §5's "exactly one composed hook" rule, with the two-hook
 * exception reserved for a View that genuinely combines two domains' data —
 * not the case here). Keeping the branch here instead means `KioskShellView`
 * is back down to its one real domain (`useDeviceEnrollment`).
 */
export function KioskPunchView() {
  const {
    staffId,
    staffName,
    status,
    currentTimeLog,
    staffMatches,
    isSubmitting,
    error,
    identificationBlocked,
    statusUnknown,
    identify,
    submitPunch,
    startBreak,
    reset,
  } = useTimeTracking();
  const [pin, setPin] = useState('');
  // `TimeLogResponseDto.clockInAt` is typed `Date` (backend TDD §13) but arrives over the wire
  // as a JSON string (no reviver) — normalize either shape to the ISO string `useElapsedTime`
  // expects.
  const clockInAtIso =
    status !== 'CLOCKED_OUT' && currentTimeLog?.clockInAt ? new Date(currentTimeLog.clockInAt).toISOString() : null;
  const elapsed = useElapsedTime(clockInAtIso);

  const handleDigit = useCallback((digit: string) => setPin((prev) => (prev + digit).slice(0, PIN_LENGTH)), []);
  const handleBackspace = useCallback(() => setPin((prev) => prev.slice(0, -1)), []);
  const handleClear = useCallback(() => setPin(''), []);

  const handleIdentify = useCallback(async () => {
    await identify(pin);
    setPin('');
  }, [identify, pin]);

  const handlePunch = useCallback(async () => {
    await submitPunch(pin);
    setPin('');
  }, [submitPunch, pin]);

  const handleStartBreak = useCallback(async () => {
    await startBreak(pin);
    setPin('');
  }, [startBreak, pin]);

  const handleReset = useCallback(() => {
    reset();
    setPin('');
  }, [reset]);

  if (staffMatches.length > 0) {
    return <StaffPickerView />;
  }

  if (!staffId) {
    return (
      <Root>
        <Typography variant="h4">Enter your PIN</Typography>
        <PinPad value={pin} maxLength={PIN_LENGTH} disabled={isSubmitting} onDigit={handleDigit} onBackspace={handleBackspace} onClear={handleClear} />
        {error ? <ErrorText variant="body2">{error}</ErrorText> : null}
        <Button variant="contained" isLoading={isSubmitting} disabled={identificationBlocked || pin.length !== PIN_LENGTH} onClick={handleIdentify}>
          Continue
        </Button>
      </Root>
    );
  }

  return (
    <Root>
      {status !== 'CLOCKED_OUT' ? (
        <ActiveShiftPanel staffName={staffName ?? ''} status={status} elapsedLabel={elapsed.formatted} />
      ) : (
        <Typography variant="h5">{staffName}</Typography>
      )}
      <PinPad value={pin} maxLength={PIN_LENGTH} disabled={isSubmitting} onDigit={handleDigit} onBackspace={handleBackspace} onClear={handleClear} />
      {error ? <ErrorText variant="body2">{error}</ErrorText> : null}
      <ClockActionButton
        status={status}
        isLoading={isSubmitting}
        disabled={statusUnknown || pin.length !== PIN_LENGTH}
        onAction={handlePunch}
      />
      {status === 'CLOCKED_IN' ? (
        <Button
          variant="outlined"
          disabled={statusUnknown || isSubmitting || pin.length !== PIN_LENGTH}
          onClick={handleStartBreak}
        >
          Start Break
        </Button>
      ) : null}
      <Button variant="text" onClick={handleReset}>
        Not you?
      </Button>
    </Root>
  );
}
