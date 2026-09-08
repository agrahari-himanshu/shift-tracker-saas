/**
 * TDD §11 — abstraction over the Gemini call so `AiScheduleProcessor` never talks to `fetch`/
 * an SDK directly. Injected via this DI token (mirrors `PLAN_CONTEXT_RESOLVER`'s pattern) so
 * unit/e2e tests substitute a deterministic test double instead of hitting a real, costed
 * Gemini endpoint — `ai-schedule-abuse.e2e-spec.ts` (TDD §15) needs to seed/assert against
 * generated `Shift` rows without depending on network access or a live API key in CI.
 */
export const GEMINI_SCHEDULE_CLIENT = 'GEMINI_SCHEDULE_CLIENT';

export interface GeneratedShiftSuggestion {
  staffId: string;
  /** ISO 8601 datetime. */
  startTime: string;
  /** ISO 8601 datetime. */
  endTime: string;
}

export interface GenerateScheduleInput {
  weekStartDate: string;
  restaurantTimezone: string;
  staff: Array<{ id: string; name: string; weeklyHourCapHours: number | null }>;
  targetHoursPerStaff?: Record<string, number>;
}

export interface GeminiScheduleClient {
  generateSchedule(input: GenerateScheduleInput): Promise<GeneratedShiftSuggestion[]>;
}
