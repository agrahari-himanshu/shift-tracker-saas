import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';
import { JurisdictionRuleDto } from './upsert-payroll-policy-request.dto';

/**
 * TDD §8.2/§3 — a resolved/stored `PayrollAdjustmentPolicy` row. `scope` and exactly one of
 * `companyId`/`restaurantId` (per §3's schema — `restaurantId` is null unless `scope=RESTAURANT`)
 * tell the caller which level this row governs; resolution order itself (Restaurant overrides
 * Company entirely, not merged) lives in `timelogs/payroll-policy-resolver.ts`, not here.
 */
@Exclude()
export class PayrollPolicyResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty({ enum: ['COMPANY', 'RESTAURANT'] })
  scope!: 'COMPANY' | 'RESTAURANT';

  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty({ nullable: true })
  restaurantId!: string | null;

  @Expose()
  @ApiProperty()
  roundingIncrementMinutes!: number;

  @Expose()
  @ApiProperty({ enum: ['UP', 'DOWN', 'NEAREST'] })
  roundingDirection!: 'UP' | 'DOWN' | 'NEAREST';

  @Expose()
  @ApiProperty()
  gracePeriodMinutes!: number;

  @Expose()
  @ApiProperty()
  autoDeductBreakMinutes!: number;

  @Expose()
  @ApiProperty({ nullable: true })
  autoDeductBreakThresholdMinutes!: number | null;

  @Expose()
  @Type(() => JurisdictionRuleDto)
  @ApiProperty({ nullable: true, type: JurisdictionRuleDto })
  jurisdictionRule!: JurisdictionRuleDto | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
