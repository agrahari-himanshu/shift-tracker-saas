import { useCallback, useEffect, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, Card, Pill, useElapsedTime, useNow } from '@shift-tracker/ui';
import { PinPad } from '../../components/PinPad';
import { ClockActionButton } from '../../components/ClockActionButton';
import { ActiveShiftPanel } from '../../components/ActiveShiftPanel';
import { useTimeTracking } from '../../hooks/useTimeTracking';
import { useDeviceEnrollment } from '../../hooks/useDeviceEnrollment';
import { StaffPickerView } from '../StaffPickerView';
import {
  CardLabel,
  CtaButton,
  ErrorText,
  Heading,
  HeaderChipRow,
  Root,
  Subtitle,
} from './KioskPunchView.styles';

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
 * not the case for that routing branch). Keeping the branch here instead
 * means `KioskShellView` is back down to its one real domain
 * (`useDeviceEnrollment`).
 *
 * This View does, separately, call `useDeviceEnrollment` itself for the
 * not-identified screen's location chip (`restaurantName`) — genuinely
 * combining the device domain's data with the time-tracking domain's, per
 * §5's two-hook exception, rather than routing on it.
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
  const { restaurantName } = useDeviceEnrollment();
  const [pin, setPin] = useState('');
  // Brief red flash/shake on the PIN dots, driven purely by `error` transitions — the pure
  // `PinPad` never inspects `error` itself (frontend TDD §3.3), it only renders this prop.
  const [shake, setShake] = useState(false);
  // `TimeLogResponseDto.clockInAt` is typed `Date` (backend TDD §13) but arrives over the wire
  // as a JSON string (no reviver) — normalize either shape to the ISO string `useElapsedTime`
  // expects.
  const clockInAtIso =
    status !== 'CLOCKED_OUT' && currentTimeLog?.clockInAt ? new Date(currentTimeLog.clockInAt).toISOString() : null;
  const elapsed = useElapsedTime(clockInAtIso);
  // Drives the header date/clock chips on the not-identified screen. Pure local hook (frontend
  // TDD §4.1) — no fetching, so it's fine to call unconditionally alongside the one composed
  // hook above.
  const now = useNow();
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const clockLabel = now.toLocaleTimeString(undefined, { hour12: false });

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

  useEffect(() => {
    if (!error) return;
    setShake(true);
    const timer = setTimeout(() => setShake(false), 400);
    return () => clearTimeout(timer);
  }, [error]);

  // Physical-keyboard support for the numeric keypad — a kiosk device may have a keyboard
  // attached (or this may be viewed in a desktop browser during development), and the on-screen
  // buttons shouldn't be the only way to enter a PIN. Lives here rather than in `PinPad` because
  // it's a side effect (a global event listener), and `PinPad` stays a pure, props-only
  // component per frontend TDD §3.3.
  useEffect(() => {
    if (staffMatches.length > 0 || isSubmitting) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key >= '0' && event.key <= '9') {
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        handleBackspace();
      } else if (event.key === 'Escape' || event.key === 'Delete') {
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [staffMatches.length, isSubmitting, handleDigit, handleBackspace, handleClear]);

  // Auto-submit once the PIN reaches full length — removes the extra "Continue" tap. Guarded
  // by `isSubmitting`/`identificationBlocked` the same way the old button's `disabled` was, so
  // this never double-fires or retries against a known-unavailable identify service.
  useEffect(() => {
    if (staffId || staffMatches.length > 0) return;
    if (isSubmitting || identificationBlocked) return;
    if (pin.length !== PIN_LENGTH) return;
    void handleIdentify();
  }, [pin, staffId, staffMatches.length, isSubmitting, identificationBlocked, handleIdentify]);

  if (staffMatches.length > 0) {
    return <StaffPickerView />;
  }

  if (!staffId) {
    return (
      <Root>
        <HeaderChipRow>
          <Pill variant="outlined">{dateLabel}</Pill>
          <Pill variant="filled" aria-label="Current time">
            {clockLabel}
          </Pill>
          {restaurantName ? <Pill variant="outlined">{restaurantName}</Pill> : null}
        </HeaderChipRow>
        <Heading variant="h4">Staff Time Clock</Heading>
        <Subtitle variant="body2">
          Enter your assigned {PIN_LENGTH}-digit PIN to Clock In or Clock Out
        </Subtitle>
        <Card>
          <CardLabel variant="caption">{PIN_LENGTH}-Digit Staff PIN</CardLabel>
          <PinPad
            value={pin}
            maxLength={PIN_LENGTH}
            disabled={isSubmitting}
            shake={shake}
            onDigit={handleDigit}
            onBackspace={handleBackspace}
            onClear={handleClear}
          />
          {error ? <ErrorText variant="body2">{error}</ErrorText> : null}
          <CtaButton isLoading={isSubmitting} disabled={pin.length !== PIN_LENGTH}>
            Enter {PIN_LENGTH}-Digit Code
          </CtaButton>
        </Card>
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
