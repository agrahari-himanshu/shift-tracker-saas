import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import { EMAIL_ADAPTER, EmailAdapter } from './adapters/email-adapter.interface';
import { NotificationTemplateKey, TemplateVariables, renderTemplate } from './notifications.templates';

/**
 * TDD §6.6 — the only module allowed to talk to the email adapter directly. `send()` checks
 * `EmailSuppression` first and no-ops (logs, doesn't throw) against a suppressed address, so a
 * bounced/complained address never gets re-attempted and damages the sending domain's
 * reputation. Callers (auth/companies) fire this without awaiting — a notification failure
 * must never fail the request that triggered it.
 */
@Injectable()
export class NotificationsService {
  constructor(
    @Inject(EMAIL_ADAPTER) private readonly adapter: EmailAdapter,
    private readonly prisma: PrismaService,
    private readonly logger: PinoLogger,
    private readonly config: ConfigService,
  ) {
    this.logger.setContext('NotificationsService');
  }

  async send(template: NotificationTemplateKey, to: string, vars: TemplateVariables): Promise<void> {
    try {
      const suppressed = await this.prisma.emailSuppression.findUnique({ where: { email: to } });
      if (suppressed) {
        this.logger.warn({ to, template }, 'Skipped send: address is suppressed');
        return;
      }

      const { subject, text } = renderTemplate(template, vars);
      await this.adapter.sendEmail(to, subject, text);
    } catch (err) {
      // Fire-and-forget from the caller's perspective: a notification failure never
      // propagates back to fail the HTTP request that triggered it.
      this.logger.error({ err, to, template }, 'Failed to send notification');
    }
  }

  buildLink(path: string, token: string): string {
    const base = this.config.get<string>('APP_BASE_URL', 'http://localhost:5173');
    return `${base}${path}?token=${encodeURIComponent(token)}`;
  }
}
