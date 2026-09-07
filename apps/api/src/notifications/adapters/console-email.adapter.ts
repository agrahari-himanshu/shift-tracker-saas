import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { EmailAdapter } from './email-adapter.interface';

/**
 * Local-dev adapter behind the same `EmailAdapter` interface as the real SES adapter
 * (TDD §6.6) — selected via `NOTIFICATIONS_ADAPTER=console`, so `docker-compose` dev/test
 * never needs real AWS credentials. Logs instead of delivering.
 */
@Injectable()
export class ConsoleEmailAdapter implements EmailAdapter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext('ConsoleEmailAdapter');
  }

  async sendEmail(to: string, subject: string, text: string): Promise<void> {
    this.logger.info({ to, subject, text }, 'Email would be sent (console adapter)');
  }
}
