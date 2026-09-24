import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreatePayrollPeriodRequestDto } from '@shift-tracker/types';
import { PrismaService } from '../common/prisma/prisma.service';

/**
 * PayrollPeriodsService — TDD §3/§8.3 (2026-09-24 revision note, "payroll period locking," now
 * in scope). All three writes go through the ordinary tenant-scoped `PrismaService` — the
 * Prisma middleware injects/enforces `companyId` on every query, so a cross-tenant `id` for
 * `lock`/`reopen` 404s (never 403) the same way every other tenant-owned lookup in this codebase
 * does, and `create` never accepts a client-supplied `companyId`.
 *
 * Nothing else in the codebase creates a `PayrollPeriod` yet, so `createForRestaurant` is this
 * change's own judgment call on the creation mechanism (an explicit
 * `POST /restaurants/:id/payroll-periods`) rather than e.g. an implicit upsert-on-lock.
 */
@Injectable()
export class PayrollPeriodsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * `GET /restaurants/:id/payroll-periods` — lists periods for a restaurant, ordered newest
   * first (matches `TimeLogsService.listByRestaurant`'s `orderBy desc` convention). Tenant
   * scoping and the 404-on-cross-tenant-restaurant behavior live in the controller (via
   * `RestaurantsService.getById`), same as every other restaurant-scoped list — this method
   * itself relies on the ordinary tenant-scoped `PrismaService` middleware.
   *
   * `coveringDate` narrows to the single period where `periodStart <= coveringDate < periodEnd`
   * (end exclusive) so the frontend can resolve "what period covers this TimeLog's date" without
   * pulling full history.
   */
  async listByRestaurant(restaurantId: string, coveringDate?: Date) {
    return this.prisma.payrollPeriod.findMany({
      where: {
        restaurantId,
        ...(coveringDate ? { periodStart: { lte: coveringDate }, periodEnd: { gt: coveringDate } } : {}),
      },
      orderBy: { periodStart: 'desc' },
    });
  }

  /** TDD §4.3 — cross-tenant access to an existing PayrollPeriod returns 404, never 403. */
  async getById(id: string) {
    const period = await this.prisma.payrollPeriod.findUnique({ where: { id } });
    if (!period) throw new NotFoundException();
    return period;
  }

  async createForRestaurant(restaurantId: string, companyId: string, dto: CreatePayrollPeriodRequestDto) {
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);
    if (periodEnd <= periodStart) {
      throw new BadRequestException('periodEnd must be after periodStart.');
    }

    return this.prisma.payrollPeriod.create({
      data: { restaurantId, companyId, periodStart, periodEnd },
    });
  }

  /**
   * TDD §8.3 — `POST /payroll-periods/:id/lock`. Resets `needsReexport` to `false`: re-locking
   * implies the reconciliation/re-export a prior reopen was for has now happened (this field is
   * a backend-engineer addition, not named by the TDD — see the model's own schema comment).
   */
  async lock(id: string, actorUserId: string) {
    await this.getById(id);
    return this.prisma.payrollPeriod.update({
      where: { id },
      data: {
        status: 'LOCKED',
        lockedAt: new Date(),
        lockedByUserId: actorUserId,
        needsReexport: false,
      },
    });
  }

  /**
   * TDD §8.3 — `POST /payroll-periods/:id/reopen`. This IS the unlock action (FDD §7.4's
   * access-symmetry principle applied to period state, per the TDD's own revision note) — there
   * is no separate unlock endpoint. Sets `needsReexport: true`: the TDD's revision note says a
   * correction landing after reopen should "re-flag the period for re-export."
   */
  async reopen(id: string, actorUserId: string) {
    await this.getById(id);
    return this.prisma.payrollPeriod.update({
      where: { id },
      data: {
        status: 'OPEN',
        reopenedAt: new Date(),
        reopenedByUserId: actorUserId,
        needsReexport: true,
      },
    });
  }
}
