/**
 * BILLING_FDD §6/§9/§12 (Phase B2) — job contract + BullMQ naming for webhook processing and
 * trial-expiry notification. Mirrors `AbandonedShiftProcessor`'s "one queue, one Worker,
 * dispatch on `job.name`" shape (`../timelogs/abandoned-shift.queue.ts`) rather than
 * provisioning a second queue for the trial-expiry scan: both jobs are low-frequency `billing`
 * housekeeping/webhook-reaction work owned by the same module, so a second, independently-coded
 * Worker on a second queue would be exactly the kind of infrastructure proliferation the
 * 2026-09-08 product-owner revision note (referenced in `abandoned-shift.queue.ts`) already
 * rejected for `schedules-ai`'s draft-cleanup job.
 */
export const BILLING_EVENT_QUEUE = 'billing-events';

export const PROCESS_EVENT_JOB_NAME = 'process-event';
export const TRIAL_EXPIRY_SCAN_JOB_NAME = 'trial-expiry-scan';

/** One-shot job enqueued per webhook delivery that passes signature verification and is not a
 * duplicate `(provider, providerEventId)` — carries only the `BillingEvent.id` so the processor
 * re-reads the row fresh (the row, not the payload, is this job's source of truth). */
export interface ProcessBillingEventJobData {
  billingEventId: string;
}

/** No payload needed — the repeatable trial-expiry scan re-scans its full target set on each
 * tick, mirroring `AbandonedShiftJobData`'s identical shape. */
export type TrialExpiryScanJobData = Record<string, never>;

/** BILLING_FDD §7's trial window is provider-defined per plan (`Plan.trialDays`); this scan's
 * own tick interval is an implementation default (not TDD/FDD-fixed), chosen coarse enough that
 * a company sees the notification well before `trialEndsAt` without hammering the DB — flagged
 * in the final report as a product-owner-confirmable choice, same posture as `ALERT_SCAN_INTERVAL_MS`. */
export const TRIAL_EXPIRY_SCAN_INTERVAL_MS = 60 * 60 * 1000; // hourly
