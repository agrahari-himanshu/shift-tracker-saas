import { useState } from 'react';
import createContainer from 'constate';
import type { TimeLogResponseDto } from '@shift-tracker/types';
import type { StaffIdentityMatch } from '../services/staffIdentityService';
import type { ClockStatus } from '../components/ClockActionButton';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching/persistence.
 * `useTimeTracking` is the composed hook that owns PIN-driven staff
 * identification and the punch round-trips against this state. Split
 * `currentTimeLog`/`status` from `staffMatches`/`isSubmitting` isn't needed
 * here (§7.5) — every field in this raw context changes together on the
 * same user action (one PIN submission at a time), so one `createContainer`
 * is enough; there's no disjoint-subset consumer to protect from
 * over-rendering the way `StaffContext`'s list vs. loading flag split is.
 */
function useTimeLogContextValue() {
  const [staffId, setStaffId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState<string | null>(null);
  const [status, setStatus] = useState<ClockStatus>('CLOCKED_OUT');
  const [currentTimeLog, setCurrentTimeLog] = useState<TimeLogResponseDto | null>(null);
  const [staffMatches, setStaffMatches] = useState<StaffIdentityMatch[]>([]);

  return {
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
  };
}

export const [TimeLogProvider, useTimeLogContext] = createContainer(useTimeLogContextValue);
