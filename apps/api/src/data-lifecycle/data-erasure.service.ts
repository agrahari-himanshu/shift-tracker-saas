import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';

/**
 * bcrypt cost for the unusable placeholder hashes written on erasure (PIN/password). Any
 * fixed, valid cost works here — the resulting hash is never compared against a real
 * plaintext again, since the row it belongs to is marked erased and excluded from every
 * PIN/password verification path (`Staff.isDeleted`/`erasedAt`, no login path for Staff at
 * all). Matches `StaffService`'s PIN cost so this doesn't stand out as a different class of
 * hash in the data.
 */
const ERASURE_PLACEHOLDER_BCRYPT_COST = 8;

/** PII keys scrubbed out of historical `AuditLog.metadata` JSON on erasure (TDD §13.3's audit
 * rows survive erasure — only the subject's PII *within* them is anonymized, per FDD §8.2's
 * "anonymize the subject's PII within audit rows rather than deleting the audit rows" rule). */
const PII_METADATA_KEYS = ['name', 'email', 'phone', 'employmentDetails'];

function scrubPii(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(scrubPii);
  const clone: Record<string, unknown> = { ...(value as Record<string, unknown>) };
  for (const key of PII_METADATA_KEYS) {
    if (key in clone && clone[key] !== null && clone[key] !== undefined) {
      clone[key] = '[erased]';
    }
  }
  for (const nestedKey of ['body', 'before', 'after']) {
    if (clone[nestedKey] && typeof clone[nestedKey] === 'object') {
      clone[nestedKey] = scrubPii(clone[nestedKey]);
    }
  }
  return clone;
}

export interface EraseResult {
  subjectId: string;
  erasedAt: Date;
}

/**
 * FDD §8.2 (2026-09-24 GDPR/CCPA revision) — right-to-erasure, distinct from and stronger than
 * `isDeleted`. Two subjects: `Staff` (no login, PII fully owned by the requesting company) and
 * `User` (self-erasure only). Both:
 *   1. Irreversibly overwrite PII columns on the subject's own row (never delete the row — FKs
 *      from `Shift`/`TimeLog`/`AuditLog`/`CompanyMembership` etc. must keep resolving).
 *   2. Never touch payroll-affecting data (`Shift`/`TimeLog` rows, `paidMinutes`/`breakMinutes`)
 *      — only the subject's own PII columns.
 *   3. Anonymize PII embedded in historical `AuditLog.metadata` JSON that references this
 *      subject, WITHOUT deleting those `AuditLog` rows (audit-integrity requirement, TDD §13.3
 *      — the row, actor, action, and timestamps must survive; only the PII text inside is
 *      scrubbed).
 *   4. Write a new, non-PII-bearing `AuditLog` row recording the erasure itself.
 * Used directly by both the HTTP-triggered controllers (owner/self-initiated) and
 * `RetentionHandler` (system-initiated, `actorUserId: null`, same as every other unauthenticated
 * housekeeping write in this codebase, e.g. `AbandonedShiftHandler`).
 */
@Injectable()
export class DataErasureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Erases a single `Staff` row's PII. Tenant-scoped implicitly — `prisma.staff.findUnique`
   * only resolves rows within the caller's `companyId` (fail-closed middleware), so a
   * cross-tenant `staffId` 404s exactly like every other Staff lookup in this codebase.
   */
  async eraseStaff(
    staffId: string,
    input: { actorUserId: string | null; reason: string; action?: string },
  ): Promise<EraseResult> {
    const staff = await this.prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff) throw new NotFoundException();
    if (staff.erasedAt) return { subjectId: staff.id, erasedAt: staff.erasedAt };

    const erasedAt = new Date();
    const unusablePinHash = await bcrypt.hash(randomUUID(), ERASURE_PLACEHOLDER_BCRYPT_COST);
    const anonymizedName = `Erased Staff ${staff.id.slice(0, 8)}`;

    const historicalRows = await this.prisma.auditLog.findMany({
      where: { entityType: 'Staff', entityId: staffId },
    });

    await this.prisma.$transaction([
      this.prisma.staff.update({
        where: { id: staffId },
        data: {
          name: anonymizedName,
          pinHash: unusablePinHash,
          employmentDetails: Prisma.DbNull,
          isDeleted: true,
          erasedAt,
        },
      }),
      ...historicalRows.map((row) => {
        const scrubbed = scrubPii(row.metadata);
        return this.prisma.auditLog.update({
          where: { id: row.id },
          data: { metadata: (scrubbed === null ? Prisma.DbNull : scrubbed) as never },
        });
      }),
      this.auditLogService.buildRecordOp({
        companyId: staff.companyId,
        restaurantId: staff.restaurantId,
        actorUserId: input.actorUserId,
        action: input.action ?? 'staff.erased',
        entityType: 'Staff',
        entityId: staffId,
        metadata: { reason: input.reason },
      }),
    ]);

    return { subjectId: staffId, erasedAt };
  }

  /**
   * Self-erasure only for `User` — a Company Owner cannot erase their own account while they
   * still own a company (their email is the FK-adjacent identity the whole tenant hangs off of;
   * transferring/deleting ownership is a separate, undesigned flow, out of scope here). Scrubs
   * `email`/`passwordHash`, revokes every refresh token, and anonymizes this user's PII inside
   * historical `AuditLog.metadata` rows scoped to the requesting company (never cross-tenant).
   */
  async eraseUser(
    userId: string,
    input: { actorUserId: string | null; reason: string; companyId: string; action?: string },
  ): Promise<EraseResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { ownedCompanies: { where: { isDeleted: false } } },
    });
    if (!user) throw new NotFoundException();
    if (user.erasedAt) return { subjectId: user.id, erasedAt: user.erasedAt };
    if (user.ownedCompanies.length > 0) {
      throw new ConflictException('A company owner cannot be erased while still owning an active company');
    }

    const erasedAt = new Date();
    const anonymizedEmail = `erased-${user.id}@erased.invalid`;
    const unusablePasswordHash = await bcrypt.hash(randomUUID(), ERASURE_PLACEHOLDER_BCRYPT_COST);

    // Scoped to the requesting company (fail-closed tenant scoping, same as every export/read
    // in this module) — never a cross-tenant AuditLog scrub.
    const historicalRows = await this.prisma.auditLog.findMany({
      where: { actorUserId: userId, companyId: input.companyId },
    });

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { email: anonymizedEmail, passwordHash: unusablePasswordHash, erasedAt },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: erasedAt },
      }),
      ...historicalRows.map((row) => {
        const scrubbed = scrubPii(row.metadata);
        return this.prisma.auditLog.update({
          where: { id: row.id },
          data: { metadata: (scrubbed === null ? Prisma.DbNull : scrubbed) as never },
        });
      }),
      this.auditLogService.buildRecordOp({
        companyId: input.companyId,
        restaurantId: null,
        actorUserId: input.actorUserId,
        action: input.action ?? 'user.erased',
        entityType: 'User',
        entityId: userId,
        metadata: { reason: input.reason },
      }),
    ]);

    return { subjectId: userId, erasedAt };
  }
}
