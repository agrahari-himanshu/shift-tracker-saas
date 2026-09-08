import { useCallback, useState } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import type { TimeLogResponseDto } from '@shift-tracker/types';
import { useTimeLogContext } from '../contexts/TimeLogContext';
import { timelogsService } from '../services/timelogsService';
import { staffIdentityService, StaffIdentityMatch, StaffIdentityUnavailableError } from '../services/staffIdentityService';
import type { ClockStatus } from '../components/ClockActionButton';

/**
 * Derives the kiosk's clock status from the `TimeLogResponseDto` a punch endpoint just
 * returned (backend TDD §13) — the kiosk never needs a separate GET for "current status"
 * because every punch response already carries the row's current shape.
 */
function deriveStatus(timeLog: TimeLogResponseDto): ClockStatus {
  if (timeLog.clockOutAt) return 'CLOCKED_OUT';
  if (timeLog.breakStartAt && !timeLog.breakEndAt) return 'ON_BREAK';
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
 *  2. the four punch round-trips (`submitPunch`/`startBreak`) against `timelogsService`.
 *
 * No WS subscription is wired here — `apps/api/src/realtime/realtime.module.ts` is still an
 * empty scaffold (backend TDD's own `clockOut` comment), so there is no `timelog.updated`
 * event to subscribe to yet; this hook derives status entirely from each punch's own response.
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
          // A concurrent clock-in already opened a TimeLog for this staff member — resync the
          // kiosk's local status (CLOCKED_IN) from that fact rather than a second GET, since no
          // device-token-gated "get current status" endpoint exists (see the final report).
          setStatus('CLOCKED_IN');
          setError('You are already clocked in — press Clock Out to end your shift.');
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
    identify,
    selectStaff,
    submitPunch,
    startBreak,
    reset,
    clearError,
  };
}
