import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { RestaurantProvider } from '../../contexts/RestaurantContext';
import { useRestaurantManagement } from './useRestaurantManagement';
import { restaurantService } from '../../services/restaurantService';

vi.mock('../../services/restaurantService', () => ({
  restaurantService: {
    listRestaurants: vi.fn(),
    createRestaurant: vi.fn(),
    updateRestaurant: vi.fn(),
    deleteRestaurant: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <RestaurantProvider>{children}</RestaurantProvider>;

const restaurantList = [
  { id: 'r1', companyId: 'c1', name: 'Main St', address: '123 Main St', timezone: 'America/New_York', deviceAuthRequired: false, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  { id: 'r2', companyId: 'c1', name: 'Uptown', address: '456 Uptown Ave', timezone: 'America/Chicago', deviceAuthRequired: true, createdAt: '2026-01-02', updatedAt: '2026-01-02' },
];

describe('useRestaurantManagement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches restaurants on mount', async () => {
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    const { result } = renderHook(() => useRestaurantManagement(), { wrapper });

    await waitFor(() => expect(result.current.restaurantList).toHaveLength(2));
    expect(restaurantService.listRestaurants).toHaveBeenCalledTimes(1);
  });

  it('createRestaurant() calls the service and refetches', async () => {
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    (restaurantService.createRestaurant as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList[0]);
    const { result } = renderHook(() => useRestaurantManagement(), { wrapper });
    await waitFor(() => expect(result.current.restaurantList).toHaveLength(2));

    await act(async () => {
      await result.current.createRestaurant({ name: 'Downtown', address: '789 Downtown Rd', timezone: 'America/Denver' });
    });

    expect(restaurantService.createRestaurant).toHaveBeenCalledWith({
      name: 'Downtown',
      address: '789 Downtown Rd',
      timezone: 'America/Denver',
    });
    expect(restaurantService.listRestaurants).toHaveBeenCalledTimes(2);
  });

  it('updateRestaurant() calls the service and refetches', async () => {
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    (restaurantService.updateRestaurant as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList[0]);
    const { result } = renderHook(() => useRestaurantManagement(), { wrapper });
    await waitFor(() => expect(result.current.restaurantList).toHaveLength(2));

    await act(async () => {
      await result.current.updateRestaurant('r1', { name: 'Main St Updated' });
    });

    expect(restaurantService.updateRestaurant).toHaveBeenCalledWith('r1', { name: 'Main St Updated' });
    expect(restaurantService.listRestaurants).toHaveBeenCalledTimes(2);
  });

  it('deleteRestaurant() optimistically removes the row, then refetches to confirm', async () => {
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    let resolveDelete: () => void;
    (restaurantService.deleteRestaurant as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise<void>((resolve) => (resolveDelete = resolve)),
    );
    const { result } = renderHook(() => useRestaurantManagement(), { wrapper });
    await waitFor(() => expect(result.current.restaurantList).toHaveLength(2));

    let deletePromise: Promise<void>;
    act(() => {
      deletePromise = result.current.deleteRestaurant('r2');
    });

    // Optimistic removal happens before the (still-pending) delete call resolves.
    await waitFor(() => expect(result.current.restaurantList).toHaveLength(1));
    expect(result.current.restaurantList.find((r) => r.id === 'r2')).toBeUndefined();

    await act(async () => {
      resolveDelete!();
      await deletePromise;
    });

    expect(restaurantService.deleteRestaurant).toHaveBeenCalledWith('r2');
    expect(restaurantService.listRestaurants).toHaveBeenCalledTimes(2);
  });

  it('deleteRestaurant() reverts (refetches) the optimistic removal on error', async () => {
    (restaurantService.listRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue(restaurantList);
    (restaurantService.deleteRestaurant as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useRestaurantManagement(), { wrapper });
    await waitFor(() => expect(result.current.restaurantList).toHaveLength(2));

    await act(async () => {
      await expect(result.current.deleteRestaurant('r2')).rejects.toThrow('boom');
    });

    await waitFor(() => expect(result.current.restaurantList).toHaveLength(2));
    expect(restaurantService.listRestaurants).toHaveBeenCalledTimes(2);
  });
});
