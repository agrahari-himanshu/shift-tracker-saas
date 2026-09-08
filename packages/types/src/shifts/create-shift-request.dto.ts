import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsNotEmpty, IsString } from 'class-validator';

/**
 * TDD §3/§5 — creates a `source=MANUAL` Shift for a staff member in the current restaurant.
 * `staffId` must belong to the same restaurant (validated in `ShiftsService`); `startTime`/
 * `endTime` are ISO-8601 instants, validated `endTime > startTime` server-side.
 */
export class CreateShiftRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  staffId!: string;

  @IsISO8601()
  @ApiProperty({ example: '2026-09-10T09:00:00.000Z' })
  startTime!: string;

  @IsISO8601()
  @ApiProperty({ example: '2026-09-10T17:00:00.000Z' })
  endTime!: string;
}
