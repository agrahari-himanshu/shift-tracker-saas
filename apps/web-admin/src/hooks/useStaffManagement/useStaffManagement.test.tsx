import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { StaffProvider } from '../../contexts/StaffContext';
import { useStaffManagement } from './useStaffManagement';
import { staffService } from '../../services/staffService';
import { wsClient } from '../../services/apiClient';

vi.mock('../../services/staffService', () => ({
  staffService: {
    listStaff: vi.fn(),
    createStaff: vi.fn(),
    updateStaff: vi.fn(),
    deleteStaff: vi.fn(),
  },
}));

vi.mock('../../services/apiClient', () => ({
  wsClient: {
    on: vi.fn(),
    off: vi.fn(),
    joinRestaurant: vi.fn().mockResolvedValue(undefined),
    leaveRestaurant: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <StaffProvider>{children}</StaffProvider>;

const staffList = [
  { id: 's1', restaurantId: 'r1', companyId: 'c1', name: 'Alice', weeklyHourCap: 40, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  { id: 's2', restaurantId: 'r1', companyId: 'c1', name: 'Bob', weeklyHourCap: 30, createdAt: '2026-01-02', updatedAt: '2026-01-02' },
];

describe('useStaffManagement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches staff on mount', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });

    await waitFor(() => expect(result.current.staffList).toHaveLength(2));
    expect(staffService.listStaff).toHaveBeenCalledWith('r1');
  });

  it('createStaff() calls the service and optimistically appends the created row (no refetch)', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    const created = { id: 's3', restaurantId: 'r1', companyId: 'c1', name: 'Carol', createdAt: '2026-01-03', updatedAt: '2026-01-03' };
    (staffService.createStaff as ReturnType<typeof vi.fn>).mockResolvedValue(created);
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await result.current.createStaff({ name: 'Carol', pin: '1234' });
    });

    expect(staffService.createStaff).toHaveBeenCalledWith('r1', { name: 'Carol', pin: '1234' });
    expect(result.current.staffList).toHaveLength(3);
    expect(result.current.staffList.find((s) => s.id === 's3')).toEqual(created);
    // No refetch beyond the initial mount fetch — this is an optimistic update, not a refetch.
    expect(staffService.listStaff).toHaveBeenCalledTimes(1);
  });

  it('updateStaff() calls the service and optimistically applies the update (no refetch)', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    const updated = { ...staffList[0], name: 'Alice Updated' };
    (staffService.updateStaff as ReturnType<typeof vi.fn>).mockResolvedValue(updated);
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await result.current.updateStaff('s1', { name: 'Alice Updated' });
    });

    expect(staffService.updateStaff).toHaveBeenCalledWith('r1', 's1', { name: 'Alice Updated' });
    expect(result.current.staffList.find((s) => s.id === 's1')?.name).toBe('Alice Updated');
    expect(staffService.listStaff).toHaveBeenCalledTimes(1);
  });

  it('updateStaff() reverts the optimistic update on error by refetching from the server', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.updateStaff as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await expect(result.current.updateStaff('s1', { name: 'Alice Updated' })).rejects.toThrow('boom');
    });

    expect(result.current.staffList.find((s) => s.id === 's1')?.name).toBe('Alice');
    // The revert is a `refetch()` (re-derives truth from the server), not a
    // restore of the pre-mutation closure snapshot — one extra listStaff call
    // beyond the initial mount fetch.
    expect(staffService.listStaff).toHaveBeenCalledTimes(2);
  });

  it('deleteStaff() optimistically removes the row (no refetch)', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    let resolveDelete: () => void;
    (staffService.deleteStaff as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise<void>((resolve) => (resolveDelete = resolve)),
    );
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    let deletePromise: Promise<void>;
    act(() => {
      deletePromise = result.current.deleteStaff('s2');
    });

    // Optimistic removal happens before the (still-pending) delete call resolves.
    await waitFor(() => expect(result.current.staffList).toHaveLength(1));
    expect(result.current.staffList.find((s) => s.id === 's2')).toBeUndefined();

    await act(async () => {
      resolveDelete!();
      await deletePromise;
    });

    expect(staffService.deleteStaff).toHaveBeenCalledWith('r1', 's2');
    expect(staffService.listStaff).toHaveBeenCalledTimes(1);
  });

  it('deleteStaff() reverts the optimistic removal on error by refetching from the server', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.deleteStaff as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await expect(result.current.deleteStaff('s2')).rejects.toThrow('boom');
    });

    // Reverted via `refetch()`, not the pre-mutation closure snapshot — one
    // extra listStaff call beyond the initial mount fetch.
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));
    expect(staffService.listStaff).toHaveBeenCalledTimes(2);
  });

  it('does not clobber fresher server state pulled in by a concurrent staff.updated WS refetch when a mutation later fails', async () => {
    // Reproduces the race the reviewer flagged: an optimistic mutation starts,
    // a debounced `staff.updated` WS refetch resolves in between with fresher
    // server state, and only *then* does the original mutation's request
    // reject. The revert must not discard that fresher state by restoring an
    // older pre-mutation closure snapshot.
    const freshFromServer = [
      { ...staffList[0], name: 'Alice Fresh' },
      { ...staffList[1], weeklyHourCap: 35 },
    ];

    let updateRejecter!: (error: Error) => void;
    (staffService.listStaff as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(staffList) // initial mount fetch
      .mockResolvedValueOnce(freshFromServer); // WS-triggered refetch, mid-flight
    (staffService.updateStaff as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise((_resolve, reject) => (updateRejecter = reject)),
    );

    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));
    expect(staffService.listStaff).toHaveBeenCalledTimes(1);

    let updatePromise: Promise<void>;
    act(() => {
      updatePromise = result.current.updateStaff('s1', { name: 'Alice Updated' });
    });
    await waitFor(() =>
      expect(result.current.staffList.find((s) => s.id === 's1')?.name).toBe('Alice Updated'),
    );

    // Simulate the debounced `staff.updated` WS event landing and its refetch
    // resolving with fresher server state — all before the pending update
    // request settles.
    const updatedCall = vi.mocked(wsClient.on).mock.calls.find(([event]) => event === 'staff.updated');
    const handleUpdated = updatedCall?.[1] as (payload: { restaurantId: string; staffId: string }) => void;
    expect(handleUpdated).toBeDefined();

    act(() => handleUpdated({ restaurantId: 'r1', staffId: 's1' }));

    // Past the ~250ms debounce window — the WS-triggered refetch fires and
    // resolves with the fresher server state, while the original update
    // request above is still pending.
    await waitFor(() => expect(staffService.listStaff).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(result.current.staffList.find((s) => s.id === 's2')?.weeklyHourCap).toBe(35),
    );

    // Now let the original update request fail. Its revert must re-fetch
    // (picking up the same fresh state) rather than restore the stale
    // pre-mutation closure snapshot, which would wipe out the WS-driven
    // update above.
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValueOnce(freshFromServer);
    act(() => {
      updateRejecter(new Error('boom'));
    });
    await act(async () => {
      await expect(updatePromise!).rejects.toThrow('boom');
    });

    expect(staffService.listStaff).toHaveBeenCalledTimes(3);
    // Fresher server state survives the failed mutation's revert.
    expect(result.current.staffList.find((s) => s.id === 's2')?.weeklyHourCap).toBe(35);
  });
});
