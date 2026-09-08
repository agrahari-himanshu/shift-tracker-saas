/**
 * Staff-management service (TDD §5, StaffController). Nested under a restaurant —
 * `companyId` is resolved server-side from the JWT via `TenantGuard`, never sent
 * by the client. PIN travels plaintext in the request body; the backend hashes it
 * (bcrypt cost-8) — this service never transforms it.
 */
import type { CreateStaffRequestDto, StaffResponseDto, UpdateStaffRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const staffService = {
  listStaff: (restaurantId: string) =>
    httpClient.get<StaffResponseDto[]>(`/restaurants/${restaurantId}/staff`),

  createStaff: (restaurantId: string, body: CreateStaffRequestDto) =>
    httpClient.post<StaffResponseDto>(`/restaurants/${restaurantId}/staff`, body),

  updateStaff: (restaurantId: string, staffId: string, body: UpdateStaffRequestDto) =>
    httpClient.patch<StaffResponseDto>(`/restaurants/${restaurantId}/staff/${staffId}`, body),

  deleteStaff: (restaurantId: string, staffId: string) =>
    httpClient.delete<void>(`/restaurants/${restaurantId}/staff/${staffId}`),
};
