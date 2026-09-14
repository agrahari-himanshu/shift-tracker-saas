import { Injectable } from '@nestjs/common';
import { EmailSuppressionRepository } from '@shift-tracker/queue';
import { PrismaService } from '../common/prisma/prisma.service';

/**
 * Real `EmailSuppressionRepository` implementation, backed by the tenant-agnostic
 * `EmailSuppression` model (not tenant-scoped — suppression is keyed by email address across
 * the whole platform, not per company). Bound to `EMAIL_SUPPRESSION_REPOSITORY` in
 * `NotificationsModule`.
 */
@Injectable()
export class EmailSuppressionPrismaRepository implements EmailSuppressionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(email: string, reason: 'bounce' | 'complaint'): Promise<void> {
    await this.prisma.emailSuppression.upsert({
      where: { email },
      create: { email, reason },
      update: { reason },
    });
  }
}
