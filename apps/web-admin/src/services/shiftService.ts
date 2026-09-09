/**
 * Shift-management service (backend TDD §3/§5, `ShiftsController`). Nested
 * under a restaurant, mirroring `staffService`'s convention.
 */
import type { CreateShiftRequestDto, ShiftResponseDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const shiftService = {
  listShifts: (restaurantId: string) => httpClient.get<ShiftResponseDto[]>(`/restaurants/${restaurantId}/shifts`),

  createShift: (restaurantId: string, body: CreateShiftRequestDto) =>
    httpClient.post<ShiftResponseDto>(`/restaurants/${restaurantId}/shifts`, body),

  updateShift: (restaurantId: string, shiftId: string, body: UpdateShiftRequestDto) =>
    httpClient.patch<ShiftResponseDto>(`/restaurants/${restaurantId}/shifts/${shiftId}`, body),

  deleteShift: (restaurantId: string, shiftId: string) =>
    httpClient.delete<void>(`/restaurants/${restaurantId}/shifts/${shiftId}`),
};
