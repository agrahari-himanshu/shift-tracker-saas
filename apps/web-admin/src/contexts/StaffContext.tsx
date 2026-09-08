import { useState } from 'react';
import createContainer from 'constate';
import type { StaffResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. The composed hook
 * (`useStaffManagement`) owns fetch-on-mount, CRUD, and the `staff.updated`
 * WS-triggered refetch per the domain/WS-event table.
 */
function useStaffContextValue() {
  const [staffList, setStaffList] = useState<StaffResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { staffList, setStaffList, isLoading, setIsLoading };
}

export const [StaffProvider, useStaffContext] = createContainer(useStaffContextValue);
