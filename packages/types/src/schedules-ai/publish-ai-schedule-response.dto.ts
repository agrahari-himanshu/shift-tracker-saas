import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/** TDD §11 — result of `POST /restaurants/:id/schedules/ai-generate/:jobId/publish`. */
@Exclude()
export class PublishAiScheduleResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  draftBatchId!: string;

  @Expose()
  @ApiProperty()
  publishedCount!: number;
}
