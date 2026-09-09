/**
 * AI schedule generation service (backend TDD §5/§11, `SchedulesAiController`).
 * `generate` returns immediately with a `jobId`; the actual draft batch is
 * written asynchronously and surfaced via the `schedule.ai_job.completed` WS
 * event (see `useShiftManagement`).
 */
import type {
  AiScheduleJobResponseDto,
  GenerateAiScheduleRequestDto,
  PublishAiScheduleResponseDto,
} from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const schedulesAiService = {
  generate: (restaurantId: string, body: GenerateAiScheduleRequestDto) =>
    httpClient.post<AiScheduleJobResponseDto>(`/restaurants/${restaurantId}/schedules/ai-generate`, body),

  publish: (restaurantId: string, jobId: string) =>
    httpClient.post<PublishAiScheduleResponseDto>(
      `/restaurants/${restaurantId}/schedules/ai-generate/${jobId}/publish`,
    ),
};
