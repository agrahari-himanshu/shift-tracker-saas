export { BaseQueueService } from './base-queue.service';

export { EmailSuppressionProcessor } from './email-suppression/email-suppression.processor';
export { EMAIL_SUPPRESSION_REPOSITORY } from './email-suppression/email-suppression.repository';
export type { EmailSuppressionRepository } from './email-suppression/email-suppression.repository';
export { EMAIL_SUPPRESSION_QUEUE } from './email-suppression/email-suppression.queue';
export type { EmailSuppressionJobData } from './email-suppression/email-suppression.queue';

export { AbandonedShiftProcessor } from './abandoned-shift/abandoned-shift.processor';
export { ABANDONED_SHIFT_HANDLERS } from './abandoned-shift/abandoned-shift.handlers';
export type { AbandonedShiftHandlers } from './abandoned-shift/abandoned-shift.handlers';
export {
  ABANDONED_SHIFT_QUEUE,
  ALERT_SCAN_JOB_NAME,
  AUTO_CLOSE_JOB_NAME,
  AI_DRAFT_CLEANUP_JOB_NAME,
  ABANDONED_ALERT_SHIFT_OVERRUN_MINUTES,
  ABANDONED_ALERT_NO_SHIFT_MINUTES,
  AUTO_CLOSE_HARD_CAP_MINUTES,
  ALERT_SCAN_INTERVAL_MS,
  AUTO_CLOSE_INTERVAL_MS,
  AI_DRAFT_BATCH_MAX_AGE_MS,
  AI_DRAFT_CLEANUP_INTERVAL_MS,
} from './abandoned-shift/abandoned-shift.queue';
export type { AbandonedShiftJobData } from './abandoned-shift/abandoned-shift.queue';

export { BillingEventProcessor } from './billing-event/billing-event.processor';
export { BILLING_EVENT_HANDLERS } from './billing-event/billing-event.handlers';
export type { BillingEventHandlers } from './billing-event/billing-event.handlers';
export {
  BILLING_EVENT_QUEUE,
  PROCESS_EVENT_JOB_NAME,
  TRIAL_EXPIRY_SCAN_JOB_NAME,
  TRIAL_EXPIRY_SCAN_INTERVAL_MS,
} from './billing-event/billing-event.queue';
export type { ProcessBillingEventJobData, TrialExpiryScanJobData } from './billing-event/billing-event.queue';

export { AiScheduleProcessor } from './ai-schedule/ai-schedule.processor';
export { AI_SCHEDULE_HANDLERS } from './ai-schedule/ai-schedule.handlers';
export type { AiScheduleHandlers } from './ai-schedule/ai-schedule.handlers';
export {
  AI_SCHEDULE_QUEUE,
  GENERATE_JOB_NAME,
  SCHEDULE_AI_JOB_COMPLETED,
  SCHEDULE_AI_JOB_FAILED,
} from './ai-schedule/ai-schedule.queue';
export type { AiScheduleJobData, ScheduleAiJobCompletedPayload, ScheduleAiJobFailedPayload } from './ai-schedule/ai-schedule.queue';

export { RetentionProcessor } from './retention/retention.processor';
export { RETENTION_HANDLERS } from './retention/retention.handlers';
export type { RetentionHandlers } from './retention/retention.handlers';
export { RETENTION_QUEUE, RETENTION_PURGE_JOB_NAME, RETENTION_PURGE_INTERVAL_MS } from './retention/retention.queue';
export type { RetentionJobData } from './retention/retention.queue';
