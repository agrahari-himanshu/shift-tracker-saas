import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';

/**
 * PayrollPoliciesService — TDD §8.2/§3 (Prisma schema) — CRUD/settings only for
 * `PayrollAdjustmentPolicy`. This module owns *storing* the policy a company/restaurant
 * configures; the resolution-order lookup (Restaurant overrides Company entirely, not merged)
 * and the actual `computePaidMinutes` formula both already live in `timelogs/payroll-policy-
 * resolver.ts` / `timelogs/payroll-adjustment.calculator.ts` and are intentionally not
 * duplicated here (product-owner confirmed scope, §17 revision note 2026-09-08).
 *
 * `findFirst` (not `findUnique`) is used for the same reason `PayrollPolicyResolver` uses it:
 * `PayrollAdjustmentPolicy.companyId`/`restaurantId` are not declared `@unique`/`@@unique` in
 * `prisma/schema.prisma` — per-scope uniqueness is enforced only by the hand-edited partial
 * unique indexes (see this module's migration note in the final report), which Prisma Client's
 * typed `findUnique`/`upsert` cannot target directly.
 */
@Injectable()
export class PayrollPoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  async getCompanyPolicy(companyId: string) {
    const policy = await this.prisma.payrollAdjustmentPolicy.findFirst({
      where: { companyId, scope: 'COMPANY' },
    });
    if (!policy) throw new NotFoundException();
    return policy;
  }

  async upsertCompanyPolicy(companyId: string, dto: UpsertPayrollPolicyRequestDto) {
    return this.upsert(
      { companyId, scope: 'COMPANY' as const, restaurantId: null },
      dto,
    );
  }

  /**
   * `restaurantId` is validated by the caller (controller) to actually belong to `companyId`
   * before this runs — mirrors `RestaurantsController`/`StaffController`'s existing "resolve via
   * the tenant-scoped service first" pattern, so a cross-tenant restaurant id 404s before any
   * policy row is touched.
   */
  async getRestaurantPolicy(companyId: string, restaurantId: string) {
    const policy = await this.prisma.payrollAdjustmentPolicy.findFirst({
      where: { companyId, restaurantId, scope: 'RESTAURANT' },
    });
    if (!policy) throw new NotFoundException();
    return policy;
  }

  async upsertRestaurantPolicy(companyId: string, restaurantId: string, dto: UpsertPayrollPolicyRequestDto) {
    return this.upsert(
      { companyId, scope: 'RESTAURANT' as const, restaurantId },
      dto,
    );
  }

  /**
   * Find-then-create-or-update rather than a typed `prisma.payrollAdjustmentPolicy.upsert(...)`
   * — there is no declarative `@@unique` this module's scope key maps to (see class doc comment).
   * A genuine race (two concurrent first-time PUTs for the same scope) is caught by the
   * hand-edited partial unique index at the DB layer (`P2002`) and resolved here by falling back
   * to an update against the row the other request just won — this is an admin settings screen,
   * not a hot path, so losing a race to a retry is an acceptable cost for not needing a second
   * migration-fragile mechanism.
   */
  private async upsert(
    scopeKey: { companyId: string; scope: 'COMPANY' | 'RESTAURANT'; restaurantId: string | null },
    dto: UpsertPayrollPolicyRequestDto,
  ) {
    const existing = await this.prisma.payrollAdjustmentPolicy.findFirst({
      where:
        scopeKey.scope === 'COMPANY'
          ? { companyId: scopeKey.companyId, scope: 'COMPANY' }
          : { companyId: scopeKey.companyId, restaurantId: scopeKey.restaurantId!, scope: 'RESTAURANT' },
    });

    const data = {
      roundingIncrementMinutes: dto.roundingIncrementMinutes,
      roundingDirection: dto.roundingDirection,
      gracePeriodMinutes: dto.gracePeriodMinutes,
      autoDeductBreakMinutes: dto.autoDeductBreakMinutes,
      autoDeductBreakThresholdMinutes: dto.autoDeductBreakThresholdMinutes ?? null,
      // Nullable `Json?` field — Prisma requires the explicit `Prisma.DbNull` sentinel to write
      // a real SQL NULL (a bare `null` here is ambiguous/rejected at runtime), same pattern as
      // `TimeLog.adjustmentPolicySnapshot` in `timelogs.service.ts`.
      jurisdictionRule: dto.jurisdictionRule ? (dto.jurisdictionRule as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    };

    if (existing) {
      return this.prisma.payrollAdjustmentPolicy.update({ where: { id: existing.id }, data });
    }

    try {
      return await this.prisma.payrollAdjustmentPolicy.create({
        data: { ...scopeKey, ...data },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        // Lost the race to a concurrent first-time PUT for this exact scope — fetch and update
        // the row the other request just created instead of failing the caller's request.
        const winner = await this.prisma.payrollAdjustmentPolicy.findFirst({
          where:
            scopeKey.scope === 'COMPANY'
              ? { companyId: scopeKey.companyId, scope: 'COMPANY' }
              : { companyId: scopeKey.companyId, restaurantId: scopeKey.restaurantId!, scope: 'RESTAURANT' },
        });
        if (winner) {
          return this.prisma.payrollAdjustmentPolicy.update({ where: { id: winner.id }, data });
        }
      }
      throw err;
    }
  }
}
