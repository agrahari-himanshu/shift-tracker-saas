import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { GracePeriodWithinRoundingIncrement } from './grace-period-within-rounding-increment.validator';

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
}
