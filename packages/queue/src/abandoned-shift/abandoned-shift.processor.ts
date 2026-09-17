import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { BaseQueueService } from '../base-queue.service';
import {
  ABANDONED_SHIFT_QUEUE,
  AbandonedShiftJobData,
  ALERT_SCAN_JOB_NAME,
  AUTO_CLOSE_JOB_NAME,
  AI_DRAFT_CLEANUP_JOB_NAME,
  ALERT_SCAN_INTERVAL_MS,
  AUTO_CLOSE_INTERVAL_MS,
  AI_DRAFT_CLEANUP_INTERVAL_MS,
} from './abandoned-shift.queue';
import { ABANDONED_SHIFT_HANDLERS, AbandonedShiftHandlers } from './abandoned-shift.handlers';

/**
 * TDD §8.4 (Abandoned shift handling) / §11 (AI draft-batch cleanup) / §12
 * (`bull:timelog-housekeeping:*`). Three independent repeatable jobs, ONE Worker instance,
 * dispatched on `job.name` — via `BaseQueueService`, same as `EmailSuppressionProcessor`
 * (`packages/queue/src/email-suppression/email-suppression.processor.ts`).
 *
 * The AI-schedule draft-batch cleanup job (`runAiDraftCleanup`) lives on this shared queue
 * rather than in `schedules-ai` per the 2026-09-08 product-owner revision note directly above
 * TDD §12's `bull:timelog-housekeeping:*` key-table row: a second, independently-coded BullMQ
 * `Worker` pointed at this same queue name would be a competing consumer that silently no-ops
 * job types it doesn't recognize — the fix is one Worker (owned here) dispatching on `job.name`,
 * not a second queue. `schedules-ai` has no Worker of its own for this job; it only depends on
 * this queue's name/job-name contract (imported from `abandoned-shift.queue.ts`), never its
 * internals.
 *
 * This class owns only BullMQ Queue/Worker mechanics (registration, dispatch-by-job-name,
 * failure logging) — the actual job bodies (`runAlertScan`/`runAutoClose`/`runAiDraftCleanup`)
 * are domain logic that belongs to `timelogs` (TDD §8.4/§11: payroll calculator, tenant
 * context, audit-log construction) and are delegated to the injected `AbandonedShiftHandlers`,
 * whose concrete implementation (`AbandonedShiftHandler`) lives in `apps/api`.
 */
@Injectable()
export class AbandonedShiftProcessor extends BaseQueueService<AbandonedShiftJobData> {
  constructor(
    config: ConfigService,
    private readonly logger: PinoLogger,
    @Inject(ABANDONED_SHIFT_HANDLERS) private readonly handlers: AbandonedShiftHandlers,
  ) {
    super(config, ABANDONED_SHIFT_QUEUE);
    this.logger.setContext('AbandonedShiftProcessor');
  }

  onModuleInit(): void {
    super.onModuleInit();

    this.add(ALERT_SCAN_JOB_NAME, {}, { repeat: { every: ALERT_SCAN_INTERVAL_MS }, jobId: ALERT_SCAN_JOB_NAME }).catch(
      (err) => this.logger.error({ err }, 'failed to schedule alert-scan repeatable job'),
    );
    this.add(AUTO_CLOSE_JOB_NAME, {}, { repeat: { every: AUTO_CLOSE_INTERVAL_MS }, jobId: AUTO_CLOSE_JOB_NAME }).catch(
      (err) => this.logger.error({ err }, 'failed to schedule auto-close repeatable job'),
    );
    this.add(
      AI_DRAFT_CLEANUP_JOB_NAME,
      {},
      { repeat: { every: AI_DRAFT_CLEANUP_INTERVAL_MS }, jobId: AI_DRAFT_CLEANUP_JOB_NAME },
    ).catch((err) => this.logger.error({ err }, 'failed to schedule ai-schedule-draft-cleanup repeatable job'));
  }

  protected async processJob(job: Job<AbandonedShiftJobData>): Promise<void> {
    if (job.name === ALERT_SCAN_JOB_NAME) {
      await this.handlers.runAlertScan();
    } else if (job.name === AUTO_CLOSE_JOB_NAME) {
      await this.handlers.runAutoClose();
    } else if (job.name === AI_DRAFT_CLEANUP_JOB_NAME) {
      await this.handlers.runAiDraftCleanup();
    }
  }

  protected onJobFailed(job: Job<AbandonedShiftJobData> | undefined, err: Error): void {
    // TDD §12's BullMQ failure-mode rule: a queue failure delays this job, it never fails an
    // HTTP request — these are self-scheduled repeatable jobs with no caller waiting on them
    // (unlike, say, an AI-generation job kicked off by a controller), so "delay" here just
    // means BullMQ's own retry/backoff runs on the next tick; kiosk clock-in/out is
    // unaffected either way.
    this.logger.error({ err, jobId: job?.id }, 'timelog-housekeeping job failed');
  }
}
