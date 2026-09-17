import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { BaseQueueService } from '../base-queue.service';
import {
  BILLING_EVENT_QUEUE,
  ProcessBillingEventJobData,
  TrialExpiryScanJobData,
  PROCESS_EVENT_JOB_NAME,
  TRIAL_EXPIRY_SCAN_JOB_NAME,
  TRIAL_EXPIRY_SCAN_INTERVAL_MS,
} from './billing-event.queue';
import { BILLING_EVENT_HANDLERS, BillingEventHandlers } from './billing-event.handlers';

/**
 * BILLING_FDD §6/§7/§8/§9 (Phase B2) — the queued reaction to every verified, non-duplicate
 * webhook delivery `BillingWebhooksController` inserts a `BillingEvent` row for, plus the
 * trial-expiry notification nudge (§7). One Queue+Worker, dispatched on `job.name`, mirroring
 * `AbandonedShiftProcessor`'s shape exactly (see `billing-event.queue.ts`'s doc comment for why
 * this isn't two separate queues).
 *
 * This class owns only BullMQ Queue/Worker mechanics (registration, dispatch-by-job-name,
 * failure logging, and the `enqueueProcessEvent` passthrough `BillingWebhooksController` calls)
 * — the actual webhook-event dispatch/Subscription-status/Invoice logic
 * (`processEvent`/`runTrialExpiryScan`) is billing domain logic and is delegated to the
 * injected `BillingEventHandlers`, whose concrete implementation (`BillingEventHandler`) lives
 * in `apps/api`.
 */
@Injectable()
export class BillingEventProcessor extends BaseQueueService<ProcessBillingEventJobData | TrialExpiryScanJobData> {
  constructor(
    config: ConfigService,
    private readonly logger: PinoLogger,
    @Inject(BILLING_EVENT_HANDLERS) private readonly handlers: BillingEventHandlers,
  ) {
    super(config, BILLING_EVENT_QUEUE);
    this.logger.setContext('BillingEventProcessor');
  }

  onModuleInit(): void {
    super.onModuleInit();

    this.add(
      TRIAL_EXPIRY_SCAN_JOB_NAME,
      {},
      { repeat: { every: TRIAL_EXPIRY_SCAN_INTERVAL_MS }, jobId: TRIAL_EXPIRY_SCAN_JOB_NAME },
    ).catch((err) => this.logger.error({ err }, 'failed to schedule trial-expiry-scan repeatable job'));
  }

  protected async processJob(job: Job<ProcessBillingEventJobData | TrialExpiryScanJobData>): Promise<void> {
    if (job.name === PROCESS_EVENT_JOB_NAME) {
      await this.handlers.processEvent((job.data as ProcessBillingEventJobData).billingEventId);
    } else if (job.name === TRIAL_EXPIRY_SCAN_JOB_NAME) {
      await this.handlers.runTrialExpiryScan();
    }
  }

  protected onJobFailed(job: Job<ProcessBillingEventJobData | TrialExpiryScanJobData> | undefined, err: Error): void {
    // TDD §12's BullMQ failure-mode rule: a queue failure delays this job, it never fails the
    // webhook HTTP request (already acked 200 by the time this runs).
    this.logger.error({ err, jobId: job?.id }, 'billing-events job failed');
  }

  /** Enqueued by `BillingWebhooksController` immediately after a non-duplicate `BillingEvent`
   * insert. `jobId: billingEventId` is a second, BullMQ-level idempotency layer on top of the
   * `(provider, providerEventId)` DB unique constraint — belt-and-suspenders, not a replacement. */
  async enqueueProcessEvent(billingEventId: string): Promise<void> {
    await this.add(PROCESS_EVENT_JOB_NAME, { billingEventId }, { jobId: billingEventId });
  }
}
