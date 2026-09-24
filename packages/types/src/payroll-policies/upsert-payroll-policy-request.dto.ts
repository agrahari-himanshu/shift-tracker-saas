import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Min, ValidateNested } from 'class-validator';
import { GracePeriodWithinRoundingIncrement } from './grace-period-within-rounding-increment.validator';

/**
 * TDD §8.1/§8.2 revision note (2026-09-24) — jurisdiction-specific overtime/meal-break rules,
 * now in scope (FDD §3/§6). Nested and fully optional: a company/restaurant with no jurisdiction
 * rule configured is unaffected (existing flat weekly-cap/rounding behavior, unchanged).
 */
export class MealBreakRuleDto {
  @IsInt()
  @Min(0)
  @ApiProperty({ example: 300, description: 'A meal break is required once worked minutes exceed this threshold.' })
  requiredAfterMinutes!: number;

  @IsInt()
  @Min(0)
  @ApiProperty({ example: 30, description: 'The longest single closed break must reach at least this many minutes.' })
  minimumDurationMinutes!: number;
}

export class JurisdictionRuleDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @ApiProperty({
    required: false,
    nullable: true,
    example: 480,
    description: 'California-style daily overtime threshold, in minutes (e.g. 480 = 8hr). null = no daily-OT rule.',
  })
  dailyOvertimeThresholdMinutes?: number | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => MealBreakRuleDto)
  @ApiProperty({ required: false, nullable: true, type: MealBreakRuleDto })
  mealBreak?: MealBreakRuleDto | null;
}

/**
 * TDD §8.2/§3 — request body for `PUT /companies/:id/payroll-policy` and
 * `PUT /restaurants/:id/payroll-policy`. Both routes upsert exactly one `PayrollAdjustmentPolicy`
 * row for their own scope (COMPANY or RESTAURANT) — the client never supplies `scope`,
 * `companyId`, or `restaurantId` here; those are resolved server-side from the route/tenant
 * context (this repo's DTO invariant: a client sending tenant identity in the body is rejected
 * by the global `ValidationPipe({ forbidNonWhitelisted: true })`, not silently dropped).
 *
 * `roundingDirection` reuses Prisma's `RoundingDirection` enum values directly (`UP`/`DOWN`/
 * `NEAREST`) — TDD §8.1's calculator formula is locked as-is (§17 revision note,
 * 2026-09-08); this DTO only carries the policy's configuration fields into that already-fixed
 * formula, it does not reinterpret them.
 */
export class UpsertPayrollPolicyRequestDto {
  @IsInt()
  @Min(0)
  @ApiProperty({ example: 15, description: '0 = no rounding' })
  roundingIncrementMinutes!: number;

  @IsEnum(['UP', 'DOWN', 'NEAREST'])
  @ApiProperty({ enum: ['UP', 'DOWN', 'NEAREST'], example: 'NEAREST' })
  roundingDirection!: 'UP' | 'DOWN' | 'NEAREST';

  @IsInt()
  @Min(0)
  @GracePeriodWithinRoundingIncrement()
  @ApiProperty({
    example: 5,
    description:
      'Only affects NEAREST rounding (TDD §8.1). Must be <= Math.floor(roundingIncrementMinutes / 2) — ' +
      'past that bound the NEAREST grace conditions overlap and produce an incorrect result.',
  })
  gracePeriodMinutes!: number;

  @IsInt()
  @Min(0)
  @ApiProperty({ example: 30 })
  autoDeductBreakMinutes!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @ApiProperty({ required: false, nullable: true, example: 360, description: 'null = auto-deduct never triggers.' })
  autoDeductBreakThresholdMinutes?: number | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => JurisdictionRuleDto)
  @ApiProperty({ required: false, nullable: true, type: JurisdictionRuleDto })
  jurisdictionRule?: JurisdictionRuleDto | null;
}
