import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RetentionHandlers } from '@shift-tracker/queue';
import { PrismaService } from '../common/prisma/prisma.service';
import { runWithTenantContext } from '../common/tenant/tenant-context';
import { DataErasureService } from './data-erasure.service';

/** Config key read via `ConfigService` — the retention window, in days, before a
 * soft-deleted `Staff` row (or every `Staff` row belonging to a soft-deleted/canceled
 * `Company`) becomes eligible for the automatic PII purge below. Not hardcoded (FDD §8.2's
 * "configurable retention window" requirement) — see `apps/api/.env.example`. */
export const DATA_RETENTION_DAYS_CONFIG_KEY = 'DATA_RETENTION_DAYS';
const DEFAULT_RETENTION_DAYS = 90;

/**
 * FDD §8.2 (2026-09-24 GDPR/CCPA revision) — implementation of `RetentionHandlers` bound to
 * `RETENTION_HANDLERS` in `DataLifecycleModule`, exactly the same split `AbandonedShiftHandler`
 * uses for `ABANDONED_SHIFT_HANDLERS`: the generic Queue/Worker mechanics live in
 * `packages/queue`, the domain logic (tenant iteration, the actual purge, audit-log writes)
 * lives here.
 *
 * Deliberately does NOT touch `Shift`/`TimeLog` rows or their `paidMinutes`/`breakMinutes` —
 * `DataErasureService.eraseStaff` only ever overwrites the `Staff` row's own PII columns, so a
 * company's payroll/audit-log retention obligations (TDD §14: `AuditLog` is permanent) are
 * never put at risk by this job, per the sequencing constraint that motivated this note.
 */
@Injectable()
export class RetentionHandler implements RetentionHandlers {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly erasureService: DataErasureService,
  ) {}

  async runPurge(): Promise<void> {
    const retentionDays = this.config.get<number>(DATA_RETENTION_DAYS_CONFIG_KEY, DEFAULT_RETENTION_DAYS);
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const companies = await this.prisma.company.findMany({
      select: { id: true, isDeleted: true, updatedAt: true },
    });

    for (const company of companies) {
      await runWithTenantContext({ companyId: company.id }, async () => {
        // A canceled (soft-deleted) company past the retention window: every one of its
        // staff's PII is eligible, regardless of that individual Staff row's own
        // `isDeleted` flag — the company itself is gone, not just one staff member.
        const companyCanceledPastWindow = company.isDeleted && company.updatedAt < cutoff;

        const eligibleStaff = await this.prisma.staff.findMany({
          where: companyCanceledPastWindow
            ? { erasedAt: null }
            : { isDeleted: true, erasedAt: null, updatedAt: { lt: cutoff } },
          select: { id: true },
        });

        for (const { id: staffId } of eligibleStaff) {
          await this.erasureService.eraseStaff(staffId, {
            actorUserId: null,
            reason: `Automatic retention purge — retention window (${retentionDays} days) elapsed`,
            action: 'staff.retention_purged',
          });
        }
      });
    }
  }
}
