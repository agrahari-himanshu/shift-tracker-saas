import { useState } from 'react';
import createContainer from 'constate';
import type { ShiftResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. The composed
 * hook (`useShiftManagement`) owns fetch-on-mount, CRUD, and the debounced
 * `shift.published`/`schedule.ai_job.completed` WS-triggered refetch.
 */
function useShiftContextValue() {
  const [shifts, setShifts] = useState<ShiftResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { shifts, setShifts, isLoading, setIsLoading };
}

export const [ShiftProvider, useShiftContext] = createContainer(useShiftContextValue);
