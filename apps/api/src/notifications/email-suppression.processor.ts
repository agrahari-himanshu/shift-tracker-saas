import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../common/prisma/prisma.service';
import { EMAIL_SUPPRESSION_QUEUE, EmailSuppressionJobData } from './email-suppression.queue';

/**
 * TDD §6.6 / §12 (`bull:*`) — SES bounce/complaint SNS events land here (queued rather than
 * processed inline) and get recorded into `EmailSuppression`. A queue failure delays this
 * job; it never fails whatever HTTP request enqueued it (TDD §12's BullMQ failure-mode rule).
 */
@Injectable()
export class EmailSuppressionProcessor implements OnModuleInit, OnModuleDestroy {
  private queue?: Queue<EmailSuppressionJobData>;
  private worker?: Worker<EmailSuppressionJobData>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext('EmailSuppressionProcessor');
  }

  onModuleInit() {
    const connection = { url: this.config.get<string>('REDIS_URL', 'redis://localhost:6379') };
    this.queue = new Queue<EmailSuppressionJobData>(EMAIL_SUPPRESSION_QUEUE, { connection });
    this.worker = new Worker<EmailSuppressionJobData>(
      EMAIL_SUPPRESSION_QUEUE,
      async (job) => {
        await this.prisma.emailSuppression.upsert({
          where: { email: job.data.email },
          create: { email: job.data.email, reason: job.data.reason },
          update: { reason: job.data.reason },
        });
      },
      { connection },
    );
    this.worker.on('failed', (job, err) => {
      this.logger.error({ err, jobId: job?.id }, 'email-suppression job failed');
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  /** Called by whatever consumes the SNS bounce/complaint event (webhook, not built this phase). */
  async enqueue(data: EmailSuppressionJobData): Promise<void> {
    await this.queue?.add('suppress', data);
  }
}
