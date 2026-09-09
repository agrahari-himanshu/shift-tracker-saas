/**
 * TimeLog service (backend TDD §5/§8.3, `TimeLogsController`). Nested under a
 * restaurant, mirroring `staffService`/`shiftService`'s convention. Only
 * `listTimeLogs`/`correctTimeLog` are needed by `web-admin` today — clock-in/
 * out/break punches are kiosk-only (device-token) endpoints, not exposed here.
 */
import type { CorrectTimeLogRequestDto, TimeLogResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const timeLogService = {
  listTimeLogs: (restaurantId: string, staffId?: string) =>
    httpClient.get<TimeLogResponseDto[]>(
      `/restaurants/${restaurantId}/timelogs${staffId ? `?staffId=${staffId}` : ''}`,
    ),

  correctTimeLog: (timeLogId: string, body: CorrectTimeLogRequestDto) =>
    httpClient.patch<TimeLogResponseDto>(`/timelogs/${timeLogId}/correct`, body),
};
