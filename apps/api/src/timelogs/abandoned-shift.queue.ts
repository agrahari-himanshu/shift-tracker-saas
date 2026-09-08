/**
 * TDD §12's `bull:timelog-housekeeping:*` — the single shared BullMQ queue for all low-frequency
 * tenant housekeeping work: the abandoned-shift alert scan, the 16h safety-net auto-close
 * (§8.4), AND (per the 2026-09-08 product-owner revision note directly above this section's key
 * table) the AI-schedule unpublished-draft-batch cleanup (§11). One Worker (`AbandonedShiftProcessor`
 * in this file's sibling `.processor.ts`) dispatches on `job.name` across all three — a second,
 * independently-coded Worker instance on this same queue name would be a competing consumer that
 * silently no-ops job types it doesn't recognize, which is exactly what the revision note rejects.
 * `schedules-ai` depends on this queue's name/job-name contract (imported from here), not on any
 * internals of `timelogs`.
 */
export const ABANDONED_SHIFT_QUEUE = 'timelog-housekeeping';

/** No payload needed — all three repeatable jobs re-scan their full target set on each tick. */
export type AbandonedShiftJobData = Record<string, never>;

export const ALERT_SCAN_JOB_NAME = 'alert-scan';
export const AUTO_CLOSE_JOB_NAME = 'auto-close';
/** TDD §11 — daily unpublished AI-generated draft-batch cleanup, dispatched on this shared queue. */
export const AI_DRAFT_CLEANUP_JOB_NAME = 'ai-schedule-draft-cleanup';

/** TDD §8.4 — exact numeric thresholds, fixed by the TDD, not guessed here. */
export const ABANDONED_ALERT_SHIFT_OVERRUN_MINUTES = 60; // 1 hour past a matched Shift's endTime
export const ABANDONED_ALERT_NO_SHIFT_MINUTES = 12 * 60; // 12 hours since clockInAt, no matching Shift
export const AUTO_CLOSE_HARD_CAP_MINUTES = 16 * 60; // 16 hours since clockInAt — safety-net auto-close
export const ALERT_SCAN_INTERVAL_MS = 5 * 60 * 1000; // every 5 minutes
export const AUTO_CLOSE_INTERVAL_MS = 60 * 60 * 1000; // hourly

/** TDD §11 — an unpublished AI-generated draft batch older than 7 days is soft-deleted. */
export const AI_DRAFT_BATCH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Daily repeatable job, per TDD §11. */
export const AI_DRAFT_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
