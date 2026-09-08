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
 * `../timelogs/abandoned-shift.queue.ts`), run by the single Worker in
 * `../timelogs/abandoned-shift.processor.ts`. `schedules-ai` has no Worker or queue of its own
 * for that job — an earlier version of this file provisioned a separate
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
