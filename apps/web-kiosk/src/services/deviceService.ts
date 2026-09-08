/**
 * Device-enrollment service (TDD §9 — `POST /devices/redeem`). Sole gateway to
 * `@shift-tracker/api-client` for this flow (frontend TDD §2) — no hook/component
 * below this imports it directly. Unauthenticated by construction (this IS the
 * bootstrap of the kiosk's identity), so it's called before any device token
 * exists — `httpClient`'s `getAuthToken` simply returns `null` until redemption
 * succeeds and `deviceTokenStore.set(...)` is called.
 */
import type { DeviceRedeemResponseDto, RedeemEnrollmentCodeRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const deviceService = {
  redeem: (code: string) =>
    httpClient.post<DeviceRedeemResponseDto>('/devices/redeem', { code } satisfies RedeemEnrollmentCodeRequestDto),
};
