import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from '../common/base.dto';

/**
 * TDD §11 — returned immediately by `POST /restaurants/:id/schedules/ai-generate`; the HTTP
 * request never blocks on the Gemini call. `jobId` doubles as the draft batch's `Shift.draftBatchId`
 * (see `AiScheduleController`'s doc comment) so `POST .../ai-generate/:jobId/publish` can address
 * the same batch without a second lookup table.
 */
@Exclude()
export class AiScheduleJobResponseDto extends BaseDto {
  @Expose()
  @ApiProperty()
  jobId!: string;
}
