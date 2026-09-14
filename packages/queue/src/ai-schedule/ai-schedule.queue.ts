/**
 * TDD §11/§12 — job contract + BullMQ naming for AI schedule generation.
 *
 * `AI_SCHEDULE_QUEUE` matches TDD §12's `bull:ai-schedule:*` key exactly, and carries ONLY the
 * one-shot `generate` job triggered per `POST /restaurants/:id/schedules/ai-generate` call.
 *
 * The daily unpublished-draft-batch cleanup job is NOT on this queue — per the 2026-09-08
 * product-owner revision note above TDD §12's key table, it is dispatched (as job name
 * `AI_DRAFT_CLEANUP_JOB_NAME`) on the shared `timelog-housekeeping` queue owned by `timelogs`
 * (`ABANDONED_SHIFT_QUEUE` / `AI_DRAFT_CLEANUP_JOB_NAME` in
 * `../abandoned-shift/abandoned-shift.queue.ts`), run by the single Worker in
 * `../abandoned-shift/abandoned-shift.processor.ts`. `schedules-ai` has no Worker or queue of
 * its own for that job — an earlier version of this file provisioned a separate
 * `ai-schedule-housekeeping` queue for it, which the revision note explicitly un-blessed as
 * infrastructure proliferation for what is functionally the same class of low-frequency tenant
 * housekeeping work already running on `timelog-housekeeping`.
 */
export const AI_SCHEDULE_QUEUE = 'ai-schedule';

export const GENERATE_JOB_NAME = 'generate';

/** TDD §11's job contract, extended with `draftBatchId` — see `AiScheduleController`'s doc
 * comment: the BullMQ `jobId` returned to the caller IS this batch's `Shift.draftBatchId`
 * (set explicitly at enqueue time), so `POST .../publish` can address the batch with no second
 * lookup table. */
export interface AiScheduleJobData {
  restaurantId: string;
  companyId: string;
  requestedByUserId: string;
  weekStartDate: string; // ISO date, restaurant-local
  draftBatchId: string;
  constraints: { staffIds: string[]; targetHoursPerStaff?: Record<string, number> };
}

/**
 * TDD §10's realtime event names/payload shapes for the AI-schedule job lifecycle, duplicated
 * here (rather than imported from `apps/api`'s `realtime.events.ts`) because `packages/queue`
 * can never depend on `apps/api` (backwards-dependency constraint) — `AiScheduleProcessor`'s
 * `onJobFailed` needs the BullMQ `Job` object's `attemptsMade`/`opts` to detect permanent
 * failure, which is why that one emit stays on this queue-mechanics class rather than moving to
 * `AiScheduleHandler` with the rest of `runGenerate`'s domain logic. These string values MUST
 * stay identical to `REALTIME_EVENTS.SCHEDULE_AI_JOB_COMPLETED`/`SCHEDULE_AI_JOB_FAILED` in
 * `apps/api/src/realtime/realtime.events.ts` — both are the literal Socket.io event name
 * broadcast to `restaurant:<restaurantId>` rooms, not just an internal `EventEmitter2` label.
 */
export const SCHEDULE_AI_JOB_COMPLETED = 'schedule.ai_job.completed';
export const SCHEDULE_AI_JOB_FAILED = 'schedule.ai_job.failed';

export interface ScheduleAiJobCompletedPayload {
  restaurantId: string;
  jobId: string;
  shiftCount: number;
}

/**
 * TDD §10's 2026-09-09 revision note — fired when BullMQ marks the AI schedule generation job
 * *permanently* failed (all `attempts` per TDD §11 exhausted), never on an intermediate attempt
 * that will still be retried. Distinct from `SCHEDULE_AI_JOB_COMPLETED`, which is now scoped to
 * success paths only.
 */
export interface ScheduleAiJobFailedPayload {
  restaurantId: string;
  jobId: string;
}
