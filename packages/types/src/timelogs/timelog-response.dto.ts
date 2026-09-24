import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';
import { BreakResponseDto } from './break-response.dto';

/**
 * TDD §3/§8/§13 — TimeLog response. `adjustmentPolicySnapshot` is the resolved policy verbatim
 * at clock-out time (§8.2) — exposed so a manager reviewing a row can see exactly which rule
 * produced its `paidMinutes`/`breakMinutes`, per FDD §6's "one computed value, never hidden"
 * principle. `autoClosedAt` non-null is the signal (surfaced in web-admin) that a row still
 * needs a manual correction (§8.4).
 */
@Exclude()
export class TimeLogResponseDto extends BaseDto {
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
  staffId!: string;

  @Expose()
  @ApiProperty()
  clockInAt!: Date;

  @Expose()
  @ApiProperty({ nullable: true })
  clockOutAt!: Date | null;

  @Expose()
  @Type(() => BreakResponseDto)
  @ApiProperty({ type: () => BreakResponseDto, isArray: true })
  breaks!: BreakResponseDto[];

  @Expose()
  @ApiProperty({ nullable: true })
  breakMinutes!: number | null;

  @Expose()
  @ApiProperty({ nullable: true })
  paidMinutes!: number | null;

  @Expose()
  @ApiProperty({ nullable: true, type: 'object' })
  adjustmentPolicySnapshot!: Record<string, unknown> | null;

  @Expose()
  @ApiProperty({ nullable: true })
  deviceId!: string | null;

  @Expose()
  @ApiProperty({ nullable: true })
  abandonedAlertSentAt!: Date | null;

  @Expose()
  @ApiProperty({ nullable: true })
  autoClosedAt!: Date | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
