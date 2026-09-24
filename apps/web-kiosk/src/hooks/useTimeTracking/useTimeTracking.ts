import { useCallback, useState } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import type { TimeLogResponseDto } from '@shift-tracker/types';
import { useTimeLogContext } from '../../contexts/TimeLogContext';
import { timelogsService } from '../../services/timelogsService';
import { staffIdentityService, StaffIdentityMatch, StaffIdentityUnavailableError } from '../../services/staffIdentityService';
import type { ClockStatus } from '../../components/ClockActionButton';

/** Shown when a punch response resyncs to this status (frontend TDD §10's decided contract). */
const RESYNCED_STATUS_MESSAGE: Record<ClockStatus, string> = {
  CLOCKED_OUT: 'Your shift was already ended on another device.',
  CLOCKED_IN: 'You are already clocked in — press Clock Out to end your shift.',
  ON_BREAK: 'You are already on break — press End Break when you are ready.',
};

/** Shown when the resync call itself fails (frontend TDD §10) — never a guessed status. */
const STATUS_UNKNOWN_MESSAGE = 'Status unknown — ask your manager to confirm.';

/**
 * Derives the kiosk's clock status from a `TimeLogResponseDto` — every punch response
 * carries the row's current shape, so the normal (non-conflict) path never needs a separate
 * GET. The 409 resync path below is the one exception (frontend TDD §10).
 */
function deriveStatus(timeLog: TimeLogResponseDto): ClockStatus {
  if (timeLog.clockOutAt) return 'CLOCKED_OUT';
  // TDD §8.1 revision note (2026-09-24): "multiple breaks per shift" replaced the flat
  // breakStartAt/breakEndAt pair with a `breaks` array — ON_BREAK means any Break row with
  // breakEndAt still null (an open break), matching staff.service.ts's server-side derivation.
  if (timeLog.breaks.some((b) => b.breakEndAt === null)) return 'ON_BREAK';
  return 'CLOCKED_IN';
}

/** Maps the backend's `errorCode` (TDD §9's domain exceptions) to the kiosk-facing message. */
function errorMessageFor(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.errorCode) {
      case 'INVALID_PIN':
        return 'Incorrect PIN. Try again.';
      case 'NO_OPEN_TIMELOG':
        return 'No open shift was found — try clocking in again.';
      case 'BREAK_STATE_CONFLICT':
        return err.message;
      default:
        return 'Something went wrong. Please try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}

/**
 * Composed hook (frontend TDD §4.2) — "the one composed hook shared verbatim between
 * `web-admin` ... and `web-kiosk`" per frontend TDD §4.2's table. Owns:
 *  1. PIN-driven staff identification (`identify`/`selectStaff`) — see
 *     `services/staffIdentityService.ts` for the blocking API gap this half is built against;
 *  2. the four punch round-trips (`submitPunch`/`startBreak`) against `timelogsService`;
 *  3. resyncing verified status via `GET /staff/:id/current-status` after a `clock-in` 409
 *     `ALREADY_CLOCKED_IN` race (frontend TDD §10's decided contract) — never asserting a
 *     guessed status client-side.
 *
 * No WS subscription is wired here — `apps/api/src/realtime/realtime.module.ts` is still an
 * empty scaffold (backend TDD's own `clockOut` comment), so there is no `timelog.updated`
 * event to subscribe to yet; this hook derives status entirely from each punch's own response
 * (or, on a 409, the resync GET's response).
 */
export function useTimeTracking() {
  const {
    staffId,
    setStaffId,
    staffName,
    setStaffName,
    status,
    setStatus,
    currentTimeLog,
    setCurrentTimeLog,
    staffMatches,
    setStaffMatches,
  } = useTimeLogContext();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [identificationBlocked, setIdentificationBlocked] = useState(false);
  // Set only when a post-409 resync call itself fails (frontend TDD §10) — distinct from a
  // normal punch error, since `status` at that point is stale rather than a guess, and a
  // consumer needs a way to know it can't be trusted for the next action.
  const [statusUnknown, setStatusUnknown] = useState(false);

  const identify = useCallback(
    async (pin: string) => {
      setIsSubmitting(true);
      setError(null);
      setIdentificationBlocked(false);
      try {
        const matches = await staffIdentityService.identifyByPin(pin);
        if (matches.length === 0) {
          setError('No staff member matches that PIN.');
        } else if (matches.length === 1) {
          setStaffId(matches[0].id);
          setStaffName(matches[0].name);
        } else {
          // TDD §17a: never silently pick one — always disambiguate via the staff-picker.
          setStaffMatches(matches);
        }
      } catch (err) {
        if (err instanceof StaffIdentityUnavailableError) {
          setIdentificationBlocked(true);
          setError(err.message);
        } else {
          setError(errorMessageFor(err));
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [setStaffId, setStaffName, setStaffMatches],
  );

  const selectStaff = useCallback(
    (match: StaffIdentityMatch) => {
      setStaffId(match.id);
      setStaffName(match.name);
      setStaffMatches([]);
    },
    [setStaffId, setStaffName, setStaffMatches],
  );

  const submitPunch = useCallback(
    async (pin: string) => {
      if (!staffId) return;
      setIsSubmitting(true);
      setError(null);
      setStatusUnknown(false);
      try {
        const punch =
          status === 'CLOCKED_OUT'
            ? timelogsService.clockIn
            : status === 'CLOCKED_IN'
              ? timelogsService.clockOut
              : timelogsService.breakEnd;
        const timeLog = await punch(staffId, pin);
        setCurrentTimeLog(timeLog);
        setStatus(deriveStatus(timeLog));
      } catch (err) {
        if (err instanceof ApiError && err.errorCode === 'ALREADY_CLOCKED_IN') {
          // A concurrent clock-in raced this one — resync verified truth via
          // `GET /staff/:id/current-status` (frontend TDD §10's decided contract) rather than
          // asserting a guessed status; the real state could be ON_BREAK, not CLOCKED_IN.
          try {
            const resynced = await timelogsService.getCurrentStatus(staffId);
            setCurrentTimeLog(resynced.timeLog);
            setStatus(resynced.status);
            setError(RESYNCED_STATUS_MESSAGE[resynced.status]);
          } catch {
            // The resync call itself failed (network unreachable) — a case distinct from the
            // punch race. Never silently default to CLOCKED_IN or any other guessed value;
            // leave `status` as-is and surface the failure explicitly instead.
            setStatusUnknown(true);
            setError(STATUS_UNKNOWN_MESSAGE);
          }
        } else {
          setError(errorMessageFor(err));
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [staffId, status, setCurrentTimeLog, setStatus],
  );

  const startBreak = useCallback(
    async (pin: string) => {
      if (!staffId || status !== 'CLOCKED_IN') return;
      setIsSubmitting(true);
      setError(null);
      try {
        const timeLog = await timelogsService.breakStart(staffId, pin);
        setCurrentTimeLog(timeLog);
        setStatus(deriveStatus(timeLog));
      } catch (err) {
        setError(errorMessageFor(err));
      } finally {
        setIsSubmitting(false);
      }
    },
    [staffId, status, setCurrentTimeLog, setStatus],
  );

  const reset = useCallback(() => {
    setStaffId(null);
    setStaffName(null);
    setStatus('CLOCKED_OUT');
    setCurrentTimeLog(null);
    setStaffMatches([]);
    setError(null);
    setIdentificationBlocked(false);
    setStatusUnknown(false);
  }, [setStaffId, setStaffName, setStatus, setCurrentTimeLog, setStaffMatches]);

  const clearError = useCallback(() => setError(null), []);

  return {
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
    selectStaff,
    submitPunch,
    startBreak,
    reset,
    clearError,
  };
}
