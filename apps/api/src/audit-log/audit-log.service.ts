import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

export interface RecordAuditLogInput {
  companyId: string | null;
  restaurantId?: string | null;
  // `null` for the one legitimately unauthenticated write (TDD §9, `POST /devices/redeem`) —
  // there is no human actor for that action, and `actorUserId` has a real FK to `User`, so no
  // sentinel string value is a legal (or honest) substitute.
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
}

/**
 * TDD §13.3 — the only writer of `AuditLog` rows. `AuditLog` is deliberately excluded from
 * `TENANT_SCOPED_MODELS` (it must also serve nullable-companyId platform-level rows), so this
 * service uses the platform-admin-style unscoped write path directly rather than going
 * through the tenant-scoping Prisma middleware.
 */
@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordAuditLogInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        companyId: input.companyId,
        restaurantId: input.restaurantId ?? null,
        actorUserId: input.actorUserId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: (input.metadata ?? undefined) as never,
      },
    });
  }
}
