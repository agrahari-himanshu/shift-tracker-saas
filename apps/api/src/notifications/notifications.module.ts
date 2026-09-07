import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { EMAIL_ADAPTER } from './adapters/email-adapter.interface';
import { ConsoleEmailAdapter } from './adapters/console-email.adapter';
import { SesEmailAdapter } from './adapters/ses-email.adapter';
import { EmailSuppressionProcessor } from './email-suppression.processor';

@Module({
  providers: [
    NotificationsService,
    EmailSuppressionProcessor,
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
