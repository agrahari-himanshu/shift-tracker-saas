import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §3/§5 — Shift response. `draftBatchId`/`publishedAt` are exposed for completeness (the
 * fields already exist on the model per §11's AI-scheduling design) even though this phase
 * only creates `source=MANUAL` shifts with `publishedAt` implicitly set — AI draft/publish
 * workflow is out of scope for this module (schedules-ai, scoped separately).
 */
@Exclude()
export class ShiftResponseDto extends BaseDto {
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
  startTime!: Date;

  @Expose()
  @ApiProperty()
  endTime!: Date;

  @Expose()
  @ApiProperty({ enum: ['MANUAL', 'AI_GENERATED'] })
  source!: 'MANUAL' | 'AI_GENERATED';

  @Expose()
  @ApiProperty({ nullable: true })
  draftBatchId!: string | null;

  @Expose()
  @ApiProperty({ nullable: true })
  publishedAt!: Date | null;

  @Expose()
  @ApiProperty()
  createdAt!: Date;

  @Expose()
  @ApiProperty()
  updatedAt!: Date;
}
