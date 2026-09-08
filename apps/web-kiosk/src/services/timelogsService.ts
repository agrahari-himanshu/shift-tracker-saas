/**
 * Time-clock punch service (backend TDD §5 — `POST /staff/:id/clock-in|clock-out|break-start|
 * break-end`, plus the read-only `GET /staff/:id/current-status` resync endpoint added by TDD
 * §5/§9's revision note). Sole gateway to `@shift-tracker/api-client` for the kiosk's punch flow
 * (frontend TDD §2) — `useTimeTracking` never imports `httpClient` directly. All five routes are
 * `DeviceAuthGuard`-only (no admin session); the four punch routes re-verify the staff member's
 * PIN on every call (backend TDD §7.2/§9), matching `ClockPunchRequestDto`'s single `pin` field.
 * `current-status` needs no PIN — it's a read, not a punch.
 */
import type { TimeLogResponseDto, ClockPunchRequestDto, StaffCurrentStatusResponseDto } from '@shift-tracker/types';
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

  /**
   * Resyncs verified current-punch-state after a punch call's 409 race (frontend TDD §10's
   * decided contract) — never called on an interval, only in direct response to a 409.
   */
  getCurrentStatus: (staffId: string) =>
    httpClient.get<StaffCurrentStatusResponseDto>(`/staff/${staffId}/current-status`),
};
