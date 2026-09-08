import { useState } from 'react';
import createContainer from 'constate';
import type { RestaurantResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. The composed hook
 * (`useRestaurantManagement`) owns fetch-on-mount and CRUD.
 */
function useRestaurantContextValue() {
  const [restaurantList, setRestaurantList] = useState<RestaurantResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { restaurantList, setRestaurantList, isLoading, setIsLoading };
}

export const [RestaurantProvider, useRestaurantContext] = createContainer(useRestaurantContextValue);
