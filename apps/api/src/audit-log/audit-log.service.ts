import { Injectable } from '@nestjs/common';
import { Prisma, AuditLog } from '@prisma/client';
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
    await this.buildRecordOp(input);
  }

  /**
   * Same write as `record()`, but returns the un-awaited `PrismaPromise` instead of executing
   * it — for callers that need to batch it into an array-form `$transaction` alongside the
   * write it's auditing (e.g. `AbandonedShiftProcessor`'s auto-close/alert-scan jobs, TDD §13.3
   * "every write... goes through" + "a crash between them can't leave an un-audited
   * payroll-affecting write" — a `TimeLog` update and its `AuditLog` row must commit or fail
   * together, not as two separately-awaited statements).
   */
  buildRecordOp(input: RecordAuditLogInput): Prisma.PrismaPromise<AuditLog> {
    return this.prisma.auditLog.create({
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

  /**
   * `GET /platform/audit-log` — the one sanctioned cross-tenant `AuditLog` reader
   * (platform-admin's own explicit exception, TDD §4.1). Deliberately takes no `companyId`
   * scoping argument: omitting the `companyId` filter is the intended way to see rows across
   * every tenant, not a bug to guard against. Uses the ordinary `PrismaService` (not
   * `platformPrisma`) because `AuditLog` itself was never added to `TENANT_SCOPED_MODELS`
   * (§4.1 — it must also serve nullable-companyId platform-level rows), so the tenant-scoping
   * middleware never attaches a `WHERE companyId = ...` clause to it regardless of which client
   * runs the query.
   */
  async listAcrossTenants(filters: { companyId?: string; entityType?: string }, page: number, pageSize: number) {
    const where: Prisma.AuditLogWhereInput = {
      ...(filters.companyId ? { companyId: filters.companyId } : {}),
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
}
