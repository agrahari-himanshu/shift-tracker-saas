import { useState } from 'react';
import createContainer from 'constate';
import type { TimeLogResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. The composed hook
 * (`useTimeTracking`) owns fetch-on-mount, manual correction, and the debounced
 * `timelog.updated`/`timelog.abandoned_alert`/`timelog.weekly_cap_alert`
 * WS-triggered refetch per the domain/WS-event table.
 */
function useTimeLogContextValue() {
  const [timeLogs, setTimeLogs] = useState<TimeLogResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { timeLogs, setTimeLogs, isLoading, setIsLoading };
}

export const [TimeLogProvider, useTimeLogContext] = createContainer(useTimeLogContextValue);
