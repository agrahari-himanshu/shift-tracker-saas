/**
 * TDD §10 — Real-Time Gateway event catalog. These same string constants are used as BOTH the
 * internal `EventEmitter2` event name (what a domain service calls `.emit(...)` with, see
 * `RealtimeGateway`'s `@OnEvent(...)` handlers) AND the outward Socket.io event name broadcast
 * to `restaurant:<restaurantId>` rooms — there is no separate internal/external mapping table to
 * keep in sync, by construction.
 *
 * Payloads are intentionally thin IDs only, never full entities (TDD §10: "the client always
 * refetches via REST, which re-runs tenant scoping and RBAC on that fetch").
 */
export const REALTIME_EVENTS = {
  STAFF_UPDATED: 'staff.updated',
  SHIFT_PUBLISHED: 'shift.published',
  TIMELOG_UPDATED: 'timelog.updated',
  TIMELOG_ABANDONED_ALERT: 'timelog.abandoned_alert',
  TIMELOG_WEEKLY_CAP_ALERT: 'timelog.weekly_cap_alert',
  DEVICE_REVOKED: 'device.revoked',
  SCHEDULE_AI_JOB_COMPLETED: 'schedule.ai_job.completed',
  SCHEDULE_AI_JOB_FAILED: 'schedule.ai_job.failed',
} as const;

export interface StaffUpdatedPayload {
  staffId: string;
  restaurantId: string;
}

export interface ShiftPublishedPayload {
  restaurantId: string;
  shiftIds: string[];
}

export interface TimeLogUpdatedPayload {
  restaurantId: string;
  staffId: string;
  timeLogId: string;
}

export interface TimeLogAbandonedAlertPayload {
  restaurantId: string;
  staffId: string;
  timeLogId: string;
}

export interface TimeLogWeeklyCapAlertPayload {
  restaurantId: string;
  staffId: string;
  timeLogId: string;
}

export interface DeviceRevokedPayload {
  restaurantId: string;
  deviceId: string;
}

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
