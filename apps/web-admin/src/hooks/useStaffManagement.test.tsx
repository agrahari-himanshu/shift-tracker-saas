import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { StaffProvider } from '../contexts/StaffContext';
import { useStaffManagement } from './useStaffManagement';
import { staffService } from '../services/staffService';

vi.mock('../services/staffService', () => ({
  staffService: {
    listStaff: vi.fn(),
    createStaff: vi.fn(),
    updateStaff: vi.fn(),
    deleteStaff: vi.fn(),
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

  it('createStaff() calls the service and refetches', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.createStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList[0]);
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await result.current.createStaff({ name: 'Carol', pin: '1234' });
    });

    expect(staffService.createStaff).toHaveBeenCalledWith('r1', { name: 'Carol', pin: '1234' });
    expect(staffService.listStaff).toHaveBeenCalledTimes(2);
  });

  it('updateStaff() calls the service and refetches', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.updateStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList[0]);
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await result.current.updateStaff('s1', { name: 'Alice Updated' });
    });

    expect(staffService.updateStaff).toHaveBeenCalledWith('r1', 's1', { name: 'Alice Updated' });
    expect(staffService.listStaff).toHaveBeenCalledTimes(2);
  });

  it('deleteStaff() optimistically removes the row, then refetches to confirm', async () => {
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
    expect(staffService.listStaff).toHaveBeenCalledTimes(2);
  });

  it('deleteStaff() reverts (refetches) the optimistic removal on error', async () => {
    (staffService.listStaff as ReturnType<typeof vi.fn>).mockResolvedValue(staffList);
    (staffService.deleteStaff as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useStaffManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));

    await act(async () => {
      await expect(result.current.deleteStaff('s2')).rejects.toThrow('boom');
    });

    // Reverted via refetch — both staff members are back.
    await waitFor(() => expect(result.current.staffList).toHaveLength(2));
    expect(staffService.listStaff).toHaveBeenCalledTimes(2);
  });
});
