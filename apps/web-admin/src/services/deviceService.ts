/**
 * Device-management service (Phase 3 plan; TDD §9's Device Trust flow,
 * `DevicesService` in `apps/api/src/devices/`, landing in parallel). Sole gateway
 * to `@shift-tracker/api-client` for `Device`/`DeviceEnrollmentCode` (frontend
 * TDD §2) — no hook/component below this imports it directly.
 *
 * `GenerateEnrollmentCodeRequestDto`/`EnrollmentCodeResponseDto`/`DeviceResponseDto`
 * already exist in `@shift-tracker/types` and are used here directly, including for
 * the restaurant-scoped device list (`GET /restaurants/:restaurantId/devices`, served
 * by `RestaurantDevicesController` alongside `DevicesController` in `apps/api/src/devices/`)
 * — it returns `DeviceResponseDto[]`, so no local type is needed for it either.
 */
import type { EnrollmentCodeResponseDto, DeviceResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const deviceService = {
  generateEnrollmentCode: (restaurantId: string) =>
    httpClient.post<EnrollmentCodeResponseDto>('/devices/enrollment-codes', { restaurantId }),

  listDevices: (restaurantId: string) => httpClient.get<DeviceResponseDto[]>(`/restaurants/${restaurantId}/devices`),

  revokeDevice: (deviceId: string) => httpClient.post<void>(`/devices/${deviceId}/revoke`),
};
