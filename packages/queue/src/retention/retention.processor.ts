import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { BaseQueueService } from '../base-queue.service';
import { RETENTION_QUEUE, RetentionJobData, RETENTION_PURGE_JOB_NAME, RETENTION_PURGE_INTERVAL_MS } from './retention.queue';
import { RETENTION_HANDLERS, RetentionHandlers } from './retention.handlers';

/**
 * FDD §8.2 (2026-09-24 GDPR/CCPA revision) — the retention-window purge job, one Worker on the
 * `data-retention` queue. Structurally identical to `AbandonedShiftProcessor`: this class owns
 * only BullMQ Queue/Worker mechanics; the actual job body (`runPurge`) is domain logic delegated
 * to the injected `RetentionHandlers`, whose concrete implementation lives in `apps/api`.
 */
@Injectable()
export class RetentionProcessor extends BaseQueueService<RetentionJobData> {
  constructor(
    config: ConfigService,
    private readonly logger: PinoLogger,
    @Inject(RETENTION_HANDLERS) private readonly handlers: RetentionHandlers,
  ) {
    super(config, RETENTION_QUEUE);
    this.logger.setContext('RetentionProcessor');
  }

  onModuleInit(): void {
    super.onModuleInit();

    this.add(
      RETENTION_PURGE_JOB_NAME,
      {},
      { repeat: { every: RETENTION_PURGE_INTERVAL_MS }, jobId: RETENTION_PURGE_JOB_NAME },
    ).catch((err) => this.logger.error({ err }, 'failed to schedule purge-expired-pii repeatable job'));
  }

  protected async processJob(job: Job<RetentionJobData>): Promise<void> {
    if (job.name === RETENTION_PURGE_JOB_NAME) {
      await this.handlers.runPurge();
    }
  }

  protected onJobFailed(job: Job<RetentionJobData> | undefined, err: Error): void {
    // Same TDD §12 BullMQ failure-mode rule as `AbandonedShiftProcessor`: a queue failure delays
    // this self-scheduled repeatable job, it never fails an HTTP request.
    this.logger.error({ err, jobId: job?.id }, 'data-retention job failed');
  }
}
