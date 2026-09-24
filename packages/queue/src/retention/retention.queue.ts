/**
 * FDD §3/§8.2 (2026-09-24 GDPR/CCPA revision) — a new BullMQ housekeeping queue for the
 * retention-window purge, following the exact same one-queue/one-Worker/dispatch-on-job-name
 * pattern as `bull:timelog-housekeeping:*` (`abandoned-shift.queue.ts`). A distinct queue from
 * `timelog-housekeeping` since this job has nothing to do with shifts/abandoned punches — it
 * purges PII on soft-deleted `Staff`/canceled `Company` rows past a configurable retention
 * window (read from config by the `apps/api`-side handler, not hardcoded here).
 */
export const RETENTION_QUEUE = 'data-retention';

/** No payload needed — the one repeatable job re-scans its full target set on each tick. */
export type RetentionJobData = Record<string, never>;

export const RETENTION_PURGE_JOB_NAME = 'purge-expired-pii';

/** Daily repeatable job — same cadence as the AI-draft-cleanup housekeeping job. */
export const RETENTION_PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;
