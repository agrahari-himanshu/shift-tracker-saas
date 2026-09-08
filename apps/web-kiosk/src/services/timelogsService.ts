/**
 * Time-clock punch service (backend TDD §5 — `POST /staff/:id/clock-in|clock-out|break-start|
 * break-end`). Sole gateway to `@shift-tracker/api-client` for the kiosk's punch flow (frontend
 * TDD §2) — `useTimeTracking` never imports `httpClient` directly. All four routes are
 * `DeviceAuthGuard`-only (no admin session) and re-verify the staff member's PIN on every call
 * (backend TDD §7.2/§9), matching `ClockPunchRequestDto`'s single `pin` field.
 */
import type { TimeLogResponseDto, ClockPunchRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

const punchBody = (pin: string): ClockPunchRequestDto => ({ pin });

export const timelogsService = {
  clockIn: (staffId: string, pin: string) =>
    httpClient.post<TimeLogResponseDto>(`/staff/${staffId}/clock-in`, punchBody(pin)),

  clockOut: (staffId: string, pin: string) =>
    httpClient.post<TimeLogResponseDto>(`/staff/${staffId}/clock-out`, punchBody(pin)),

  breakStart: (staffId: string, pin: string) =>
    httpClient.post<TimeLogResponseDto>(`/staff/${staffId}/break-start`, punchBody(pin)),

  breakEnd: (staffId: string, pin: string) =>
    httpClient.post<TimeLogResponseDto>(`/staff/${staffId}/break-end`, punchBody(pin)),
};
