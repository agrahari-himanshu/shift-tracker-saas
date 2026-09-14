import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { BaseQueueService } from '../base-queue.service';
import { EMAIL_SUPPRESSION_QUEUE, EmailSuppressionJobData } from './email-suppression.queue';
import { EMAIL_SUPPRESSION_REPOSITORY, EmailSuppressionRepository } from './email-suppression.repository';

/**
 * TDD §6.6 / §12 (`bull:*`) — SES bounce/complaint SNS events land here (queued rather than
 * processed inline) and get recorded into `EmailSuppression`. A queue failure delays this
 * job; it never fails whatever HTTP request enqueued it (TDD §12's BullMQ failure-mode rule).
 */
@Injectable()
export class EmailSuppressionProcessor extends BaseQueueService<EmailSuppressionJobData> {
  constructor(
    @Inject(EMAIL_SUPPRESSION_REPOSITORY) private readonly repository: EmailSuppressionRepository,
    config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    super(config, EMAIL_SUPPRESSION_QUEUE);
    this.logger.setContext('EmailSuppressionProcessor');
  }

  protected async processJob(job: Job<EmailSuppressionJobData>): Promise<void> {
    await this.repository.upsert(job.data.email, job.data.reason);
  }

  protected onJobFailed(job: Job<EmailSuppressionJobData> | undefined, err: Error): void {
    this.logger.error({ err, jobId: job?.id }, 'email-suppression job failed');
  }

  /** Called by whatever consumes the SNS bounce/complaint event (webhook, not built this phase). */
  async enqueue(data: EmailSuppressionJobData): Promise<void> {
    await this.add('suppress', data);
  }
}
