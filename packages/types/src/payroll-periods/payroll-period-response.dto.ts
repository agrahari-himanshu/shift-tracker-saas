import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §3/§8.3 (2026-09-24 revision note) — a `PayrollPeriod` row, returned by the create/lock/
 * reopen endpoints alike (the shape doesn't differ between them, so one response DTO covers all
 * three rather than three near-identical ones — backend-engineer's judgment call).
 *
 * `needsReexport` is a backend-engineer addition, not named by the TDD: the TDD's revision note
 * says a correction landing after reopen should "re-flag the period for re-export" but doesn't
 * name a field for it. Exposed here since a manager reviewing this period needs to see that
 * signal, not just infer it from `reopenedAt` being set.
 */
@Exclude()
export class PayrollPeriodResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty()
  periodStart!: Date;

  @Expose()
  @ApiProperty()
  periodEnd!: Date;

  @Expose()
  @ApiProperty({ enum: ['OPEN', 'LOCKED'] })
  status!: 'OPEN' | 'LOCKED';

  @Expose()
  @ApiProperty({ nullable: true })
  lockedAt!: Date | null;

  @Expose()
  @ApiProperty({ nullable: true })
  lockedByUserId!: string | null;

  @Expose()
  @ApiProperty({ nullable: true })
  reopenedAt!: Date | null;

  @Expose()
  @ApiProperty({ nullable: true })
  reopenedByUserId!: string | null;

  @Expose()
  @ApiProperty()
  needsReexport!: boolean;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
