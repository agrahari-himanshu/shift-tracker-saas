import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §3/§8.1 — a single `Break` child row of a `TimeLog` (revision note, 2026-09-24:
 * "multiple breaks per shift," replaces the flat `breakStartAt`/`breakEndAt` pair that used to
 * live directly on `TimeLogResponseDto`). Default-deny (`@Exclude()` at class level), per this
 * project's serialization convention — no `timeLogId` exposed, since a `Break` is always read
 * nested under its parent `TimeLogResponseDto`.
 */
@Exclude()
export class BreakResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  breakStartAt!: Date;

  @Expose()
  @ApiProperty({ nullable: true })
  breakEndAt!: Date | null;
}
