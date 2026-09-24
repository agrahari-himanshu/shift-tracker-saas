import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

/**
 * FDD §8.2 (2026-09-24 GDPR/CCPA revision) — per-subject data export. Every read here goes
 * through the ordinary tenant-scoped `PrismaService`, so a cross-tenant subject id 404s exactly
 * like every other lookup in this codebase — there is no separate "export bypass" of tenant
 * scoping.
 */
@Injectable()
export class DataExportService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lightweight existence/tenant check, shared by the export and erasure controllers so
   * neither has to pull the full export bundle just to confirm a staffId belongs to a
   * restaurantId (404, never 403, on mismatch — same disclosure rule as `StaffController`). */
  async getStaffOrThrow(staffId: string) {
    const staff = await this.prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff) throw new NotFoundException();
    return staff;
  }

  /** `GET /restaurants/:restaurantId/staff/:staffId/data-export`. */
  async exportStaff(staffId: string) {
    const staff = await this.getStaffOrThrow(staffId);

    const [shifts, timeLogs] = await Promise.all([
      this.prisma.shift.findMany({ where: { staffId }, orderBy: { startTime: 'desc' } }),
      this.prisma.timeLog.findMany({
        where: { staffId },
        include: { breaks: true },
        orderBy: { clockInAt: 'desc' },
      }),
    ]);

    // `AuditLog` is not tenant-scoped by the Prisma middleware (TDD §4.1's deliberate
    // exclusion, so it can also serve nullable-companyId platform rows) — this query narrows
    // explicitly by `entityId` (Staff/Shift/TimeLog ids already resolved above, all of which
    // were themselves fetched through the tenant-scoped client) rather than relying on that
    // middleware, so this stays fail-closed to the subject's own records.
    const auditLogEntries = await this.prisma.auditLog.findMany({
      where: {
        OR: [
          { entityType: 'Staff', entityId: staffId },
          { entityType: 'Shift', entityId: { in: shifts.map((s) => s.id) } },
          { entityType: 'TimeLog', entityId: { in: timeLogs.map((t) => t.id) } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      staffId: staff.id,
      restaurantId: staff.restaurantId,
      companyId: staff.companyId,
      name: staff.name,
      employmentDetails: staff.employmentDetails,
      createdAt: staff.createdAt,
      shifts,
      timeLogs,
      auditLogEntries,
    };
  }

  /**
   * `GET /users/me/data-export` — self-export, scoped to the caller's current `companyId`
   * (never cross-tenant): `memberships`/`restaurantManagerAssignments`/`auditLogEntries` are
   * all filtered to that one company, even though a `User` can belong to more than one.
   */
  async exportUser(userId: string, companyId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException();

    const [memberships, restaurantManagerAssignments, auditLogEntries] = await Promise.all([
      this.prisma.companyMembership.findMany({ where: { userId, companyId } }),
      this.prisma.restaurantManager.findMany({ where: { userId, companyId } }),
      this.prisma.auditLog.findMany({
        where: { actorUserId: userId, companyId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      userId: user.id,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      memberships,
      restaurantManagerAssignments,
      auditLogEntries,
    };
  }
}
