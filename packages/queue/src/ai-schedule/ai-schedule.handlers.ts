import { AiScheduleJobData } from './ai-schedule.queue';

/**
 * Domain-logic boundary for `AiScheduleProcessor` — calling Gemini, validating suggestions, and
 * writing draft `Shift` rows (TDD §11) belong to `schedules-ai`, not to this generic queue
 * package. The concrete implementation, `AiScheduleHandler`, lives in
 * `apps/api/src/schedules-ai/ai-schedule.handler.ts` and is bound to `AI_SCHEDULE_HANDLERS` in
 * `SchedulesAiModule`.
 */
export interface AiScheduleHandlers {
  runGenerate(data: AiScheduleJobData): Promise<void>;
}

export const AI_SCHEDULE_HANDLERS = Symbol('AI_SCHEDULE_HANDLERS');
