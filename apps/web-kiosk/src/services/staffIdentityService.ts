/**
 * Staff-identification service (backend TDD §5/§9 — `POST /staff/identify`). Sole gateway to
 * `@shift-tracker/api-client` for the kiosk's PIN-to-staff resolution step (frontend TDD §2) —
 * `useTimeTracking` never imports `httpClient` directly.
 *
 * The endpoint is `DeviceAuthGuard`-only (same guard the punch endpoints in
 * `timelogsService.ts` use, no admin session) and resolves `restaurantId` from the device
 * token, matching `IdentifyStaffRequestDto`'s single `pin` field. The response is always an
 * array (`StaffIdentifyResponseDto[]`) — zero, one, or more than one match, with no
 * distinguishing signal between "wrong PIN" and "no staff exist" by design (TDD §17a).
 */
import { ApiError } from '@shift-tracker/api-client';
import type { IdentifyStaffRequestDto, StaffIdentifyResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

/**
 * Thrown when the PIN-identify call itself couldn't be made — a network/transport failure
 * (offline kiosk, DNS failure, etc.) rather than a normal backend response. `ApiError`s
 * (backend reachable but returned an error, e.g. rate-limited) are left to propagate as-is so
 * `useTimeTracking`'s existing `errorMessageFor` mapping handles them; this error is reserved
 * for the case where there's no response to map at all.
 */
export class StaffIdentityUnavailableError extends Error {
  constructor() {
    super('Staff identification is unavailable right now — check the kiosk network connection and try again.');
    this.name = 'StaffIdentityUnavailableError';
  }
}

export interface StaffIdentityMatch {
  id: string;
  name: string;
}

export const staffIdentityService = {
  async identifyByPin(pin: string): Promise<StaffIdentityMatch[]> {
    try {
      return await httpClient.post<StaffIdentifyResponseDto[]>('/staff/identify', {
        pin,
      } satisfies IdentifyStaffRequestDto);
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      throw new StaffIdentityUnavailableError();
    }
  },
};
