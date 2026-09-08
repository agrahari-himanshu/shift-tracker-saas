/**
 * Restaurant-management service (TDD §5, RestaurantsController).
 *
 * Deviation from the plan: the plan's Task 2 specifies
 * `/companies/${companyId}/restaurants[...]`, but the actual backend contract
 * (`apps/api/src/restaurants/restaurants.controller.ts`) mounts these routes at
 * `/restaurants` and `/restaurants/:id` — `companyId` is resolved server-side
 * from the JWT via `TenantGuard`, never sent by the client (a client-supplied
 * `companyId` would be rejected by the body's `ValidationPipe` allowlist
 * regardless). This service follows the real backend contract.
 */
import type {
  CreateRestaurantRequestDto,
  RestaurantResponseDto,
  UpdateRestaurantRequestDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const restaurantService = {
  listRestaurants: () => httpClient.get<RestaurantResponseDto[]>('/restaurants'),

  createRestaurant: (body: CreateRestaurantRequestDto) =>
    httpClient.post<RestaurantResponseDto>('/restaurants', body),

  updateRestaurant: (restaurantId: string, body: UpdateRestaurantRequestDto) =>
    httpClient.patch<RestaurantResponseDto>(`/restaurants/${restaurantId}`, body),

  deleteRestaurant: (restaurantId: string) =>
    httpClient.delete<RestaurantResponseDto>(`/restaurants/${restaurantId}`),
};
