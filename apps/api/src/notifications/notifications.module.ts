import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EMAIL_SUPPRESSION_REPOSITORY, EmailSuppressionProcessor } from '@shift-tracker/queue';
import { NotificationsService } from './notifications.service';
import { EMAIL_ADAPTER } from './adapters/email-adapter.interface';
import { ConsoleEmailAdapter } from './adapters/console-email.adapter';
import { SesEmailAdapter } from './adapters/ses-email.adapter';
import { EmailSuppressionPrismaRepository } from './email-suppression-prisma.repository';

@Module({
  providers: [
    NotificationsService,
    EmailSuppressionProcessor,
    EmailSuppressionPrismaRepository,
    { provide: EMAIL_SUPPRESSION_REPOSITORY, useClass: EmailSuppressionPrismaRepository },
    ConsoleEmailAdapter,
    SesEmailAdapter,
    {
      provide: EMAIL_ADAPTER,
      inject: [ConfigService, ConsoleEmailAdapter, SesEmailAdapter],
      useFactory: (config: ConfigService, consoleAdapter: ConsoleEmailAdapter, sesAdapter: SesEmailAdapter) =>
        config.get('NOTIFICATIONS_ADAPTER', 'console') === 'ses' ? sesAdapter : consoleAdapter,
    },
  ],
  exports: [NotificationsService, EmailSuppressionProcessor],
})
export class NotificationsModule {}
