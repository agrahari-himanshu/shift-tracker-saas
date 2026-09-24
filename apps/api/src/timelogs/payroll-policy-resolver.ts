import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { JurisdictionRule, MinimalPolicy } from './payroll-adjustment.calculator';

/**
 * TDD §8.2 — Payroll policy resolution order: Restaurant overrides Company entirely (not
 * merged field-by-field), then Company, then `null` ("no adjustment"). The `payroll-policies`
 * module (CRUD for `PayrollAdjustmentPolicy` rows) is owned independently and, as of this
 * change, is still an empty scaffold (`apps/api/src/payroll-policies/payroll-policies.module.ts`)
 * — there is no existing resolution logic there to reuse yet. This resolver is the one place
 * `timelogs` implements §8.2's lookup itself, directly against the tenant-scoped Prisma client,
 * so it is not a competing implementation of anything that already exists — once
 * `payroll-policies` grows a resolver of its own, this should be pointed at it instead of kept
 * as a second copy.
 *
 * Uses `findFirst` (not `findUnique`) — `PayrollAdjustmentPolicy.restaurantId`/`companyId` are
 * NOT declared `@unique`/`@@unique` in `prisma/schema.prisma`; per-scope uniqueness is enforced
 * only by the hand-edited partial unique indexes (see this phase's migration notes), which have
 * no declarative representation Prisma Client's typed `findUnique` could target.
 */
export interface ResolvedPolicySnapshot extends MinimalPolicy {
  resolvedScope: 'RESTAURANT' | 'COMPANY' | 'NONE';
  resolvedFromId: string | null;
}

@Injectable()
export class PayrollPolicyResolver {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(restaurantId: string, companyId: string): Promise<ResolvedPolicySnapshot | null> {
    const restaurantPolicy = await this.prisma.payrollAdjustmentPolicy.findFirst({
      where: { restaurantId, scope: 'RESTAURANT' },
    });
    if (restaurantPolicy) {
      return this.toSnapshot(restaurantPolicy, 'RESTAURANT');
    }

    const companyPolicy = await this.prisma.payrollAdjustmentPolicy.findFirst({
      where: { companyId, scope: 'COMPANY' },
    });
    if (companyPolicy) {
      return this.toSnapshot(companyPolicy, 'COMPANY');
    }

    // null → "no adjustment" (§8.2): paidMinutes = raw worked minutes, breakMinutes from
    // explicit punches only. No snapshot is stored on the TimeLog in this case (§8.1's
    // calculator already treats `policy: null` this way).
    return null;
  }

  private toSnapshot(
    policy: {
      id: string;
      roundingIncrementMinutes: number;
      roundingDirection: MinimalPolicy['roundingDirection'];
      gracePeriodMinutes: number;
      autoDeductBreakMinutes: number;
      autoDeductBreakThresholdMinutes: number | null;
      jurisdictionRule?: unknown;
    },
    resolvedScope: 'RESTAURANT' | 'COMPANY',
  ): ResolvedPolicySnapshot {
    return {
      roundingIncrementMinutes: policy.roundingIncrementMinutes,
      roundingDirection: policy.roundingDirection,
      gracePeriodMinutes: policy.gracePeriodMinutes,
      autoDeductBreakMinutes: policy.autoDeductBreakMinutes,
      autoDeductBreakThresholdMinutes: policy.autoDeductBreakThresholdMinutes,
      jurisdictionRule: (policy.jurisdictionRule as JurisdictionRule | null | undefined) ?? null,
      resolvedScope,
      resolvedFromId: policy.id,
    };
  }
}
