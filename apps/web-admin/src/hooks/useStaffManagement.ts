import { useCallback, useEffect } from 'react';
import type { CreateStaffRequestDto, UpdateStaffRequestDto } from '@shift-tracker/types';
import { useStaffContext } from '../contexts/StaffContext';
import { staffService } from '../services/staffService';
import { wsClient } from '../services/apiClient';

/**
 * Composed hook (frontend TDD §4.2) — owns fetch-on-mount and the create/update/
 * delete round trip for `Staff` scoped to a single `restaurantId`.
 *
 * Known gap vs. the domain/WS-event table (`StaffContext` <-> `staff.updated`):
 * this hook does NOT subscribe to the `staff.updated` WS event. Doing so
 * correctly requires debouncing same-type WS events (~250ms) via
 * `useDebouncedValue`, which does not exist yet in `packages/ui/src/hooks`
 * (only `useDisclosure`, `useFormValidationState`, `usePagination`,
 * `useSortableColumns` are exported). Per the executor's instructions, this is
 * flagged as a blocker rather than worked around with an ad hoc, undebounced
 * subscription — that would violate the "raw contexts debounce same-type WS
 * events" invariant on its own. `createStaff`/`updateStaff`/`deleteStaff` all
 * refetch after their own mutation, so the list stays correct for
 * this-tab-initiated changes; only cross-tab/cross-device `staff.updated`
 * pushes are not yet reflected live.
 *
 * The `join_restaurant`/`leave_restaurant` room lifecycle below is wired up anyway even though
 * this hook has no `staff.updated` subscriber yet — joining is what makes the room membership
 * exist server-side the moment a `staff.updated` handler is eventually added here, and it's
 * this hook's own `restaurantId` scope regardless of what it currently listens for.
 */
export function useStaffManagement(restaurantId: string) {
  const { staffList, setStaffList, isLoading, setIsLoading } = useStaffContext();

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
    wsClient.joinRestaurant(restaurantId).catch((err) => {
      console.warn(`Failed to join restaurant room "${restaurantId}" for staff updates.`, err);
    });
    return () => {
      wsClient.leaveRestaurant(restaurantId);
    };
  }, [restaurantId]);

  const createStaff = useCallback(
    async (body: CreateStaffRequestDto) => {
      await staffService.createStaff(restaurantId, body);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const updateStaff = useCallback(
    async (staffId: string, body: UpdateStaffRequestDto) => {
      await staffService.updateStaff(restaurantId, staffId, body);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const deleteStaff = useCallback(
    async (staffId: string) => {
      const previous = staffList;
      setStaffList(previous.filter((staff) => staff.id !== staffId));
      try {
        await staffService.deleteStaff(restaurantId, staffId);
        await refetch();
      } catch (error) {
        // Revert the optimistic removal by refetching the confirmed server state.
        await refetch();
        throw error;
      }
    },
    [restaurantId, staffList, setStaffList, refetch],
  );

  return { staffList, isLoading, createStaff, updateStaff, deleteStaff, refetch };
}
