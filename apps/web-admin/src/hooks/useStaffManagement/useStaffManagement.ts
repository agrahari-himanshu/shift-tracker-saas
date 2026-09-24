import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from '@shift-tracker/ui';
import type { CreateStaffRequestDto, StaffResponseDto, UpdateStaffRequestDto } from '@shift-tracker/types';
import { useStaffContext } from '../../contexts/StaffContext';
import { staffService } from '../../services/staffService';
import { wsClient } from '../../services/apiClient';

interface StaffUpdatedPayload {
  restaurantId: string;
  staffId: string;
}

/**
 * Composed hook (frontend TDD §4.2) — owns fetch-on-mount and the create/update/
 * delete round trip for `Staff` scoped to a single `restaurantId`.
 *
 * Now subscribes to the `staff.updated` WS event (`StaffContext` <-> `staff.updated`
 * per the domain/WS-event table), debounced ~250ms via `useDebouncedValue`
 * (frontend TDD §7.4) into a single refetch — the same shape `useShiftManagement`/
 * `useTimeTracking` already use. This resolves the gap flagged previously: this
 * hook was blocked on `useDebouncedValue`, which now exists in `packages/ui/src/hooks`.
 *
 * `createStaff`/`updateStaff`/`deleteStaff` apply an optimistic update to local
 * state immediately (no longer a refetch-on-mutation), and only fall back to a
 * `refetch()` to reconcile with the server if the mutation itself fails.
 */
export function useStaffManagement(restaurantId: string) {
  const { staffList, setStaffList, isLoading, setIsLoading } = useStaffContext();
  const [wsEventCount, setWsEventCount] = useState(0);
  const debouncedWsEventCount = useDebouncedValue(wsEventCount, 250);
  const isFirstDebounceTick = useRef(true);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await staffService.listStaff(restaurantId);
      setStaffList(result);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId, setIsLoading, setStaffList]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (isFirstDebounceTick.current) {
      isFirstDebounceTick.current = false;
      return;
    }
    refetch();
  }, [debouncedWsEventCount, refetch]);

  useEffect(() => {
    wsClient.joinRestaurant(restaurantId).catch((err) => {
      console.warn(`Failed to join restaurant room "${restaurantId}" for staff updates.`, err);
    });
    return () => {
      wsClient.leaveRestaurant(restaurantId);
    };
  }, [restaurantId]);

  useEffect(() => {
    const handleUpdated = (payload: StaffUpdatedPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setWsEventCount((count) => count + 1);
    };

    wsClient.on<StaffUpdatedPayload>('staff.updated', handleUpdated);

    return () => {
      wsClient.off('staff.updated', handleUpdated);
    };
  }, [restaurantId]);

  const createStaff = useCallback(
    async (body: CreateStaffRequestDto) => {
      const created = await staffService.createStaff(restaurantId, body);
      setStaffList((previous) => [...previous, created]);
    },
    [restaurantId, setStaffList],
  );

  const updateStaff = useCallback(
    async (staffId: string, body: UpdateStaffRequestDto) => {
      setStaffList((current) =>
        current.map((staff) => (staff.id === staffId ? ({ ...staff, ...body } as StaffResponseDto) : staff)),
      );
      try {
        const updated = await staffService.updateStaff(restaurantId, staffId, body);
        setStaffList((current) => current.map((staff) => (staff.id === staffId ? updated : staff)));
      } catch (error) {
        // Revert by re-deriving truth from the server rather than restoring a
        // closure-captured pre-mutation snapshot — a debounced `staff.updated`
        // WS refetch may have landed fresher state in between the optimistic
        // mutation and this failure, and a snapshot restore would silently
        // clobber it.
        await refetch();
        throw error;
      }
    },
    [restaurantId, setStaffList, refetch],
  );

  const deleteStaff = useCallback(
    async (staffId: string) => {
      setStaffList((current) => current.filter((staff) => staff.id !== staffId));
      try {
        await staffService.deleteStaff(restaurantId, staffId);
      } catch (error) {
        // Same rationale as updateStaff's catch: revert via refetch, not a
        // stale closure snapshot, so a concurrent WS-triggered refetch isn't
        // discarded.
        await refetch();
        throw error;
      }
    },
    [restaurantId, setStaffList, refetch],
  );

  return { staffList, isLoading, createStaff, updateStaff, deleteStaff, refetch };
}
