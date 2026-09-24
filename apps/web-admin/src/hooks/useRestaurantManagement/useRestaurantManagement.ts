import { useCallback, useEffect } from 'react';
import type { CreateRestaurantRequestDto, UpdateRestaurantRequestDto } from '@shift-tracker/types';
import { useRestaurantContext } from '../../contexts/RestaurantContext';
import { restaurantService } from '../../services/restaurantService';

/**
 * Composed hook (frontend TDD §4.2) — owns fetch-on-mount and the create/update/
 * delete round trip for `Restaurant`, scoped to the current company (resolved
 * server-side from the JWT — no `companyId` param here, matching
 * `restaurantService`'s real routes).
 */
export function useRestaurantManagement() {
  const { restaurantList, setRestaurantList, isLoading, setIsLoading } = useRestaurantContext();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await restaurantService.listRestaurants();
      setRestaurantList(result);
    } finally {
      setIsLoading(false);
    }
  }, [setIsLoading, setRestaurantList]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const createRestaurant = useCallback(
    async (body: CreateRestaurantRequestDto) => {
      await restaurantService.createRestaurant(body);
      await refetch();
    },
    [refetch],
  );

  const updateRestaurant = useCallback(
    async (restaurantId: string, body: UpdateRestaurantRequestDto) => {
      await restaurantService.updateRestaurant(restaurantId, body);
      await refetch();
    },
    [refetch],
  );

  const deleteRestaurant = useCallback(
    async (restaurantId: string) => {
      const previous = restaurantList;
      setRestaurantList(previous.filter((restaurant) => restaurant.id !== restaurantId));
      try {
        await restaurantService.deleteRestaurant(restaurantId);
        await refetch();
      } catch (error) {
        await refetch();
        throw error;
      }
    },
    [restaurantList, setRestaurantList, refetch],
  );

  return { restaurantList, isLoading, createRestaurant, updateRestaurant, deleteRestaurant, refetch };
}
