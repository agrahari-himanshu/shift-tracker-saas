import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { GenerateAiScheduleRequestDto } from '@shift-tracker/types';
import { AiScheduleProcessor } from './ai-schedule.processor';

@Injectable()
export class SchedulesAiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiScheduleProcessor: AiScheduleProcessor,
  ) {}

  /**
   * TDD §11 — validates `staffIds` actually belong to this restaurant (never trusted blindly
   * from the client, same discipline as `ShiftsService.assertStaffBelongsToRestaurant`), mints
   * a `draftBatchId`, and enqueues the BullMQ job. Returns the id immediately — the HTTP
   * request never blocks on the Gemini call.
   */
  async enqueueGenerate(
    companyId: string,
    restaurantId: string,
    requestedByUserId: string,
    dto: GenerateAiScheduleRequestDto,
  ): Promise<string> {
    const staffCount = await this.prisma.staff.count({
      where: { id: { in: dto.staffIds }, restaurantId, isDeleted: false },
    });
    if (staffCount !== dto.staffIds.length) {
      throw new BadRequestException('staffIds must all belong to this restaurant.');
    }

    const draftBatchId = randomUUID();
    await this.aiScheduleProcessor.enqueueGenerate({
      restaurantId,
      companyId,
      requestedByUserId,
      weekStartDate: dto.weekStartDate,
      draftBatchId,
      constraints: { staffIds: dto.staffIds, targetHoursPerStaff: dto.targetHoursPerStaff },
    });
    return draftBatchId;
  }

  /**
   * TDD §11 — "A manager calls `POST .../publish` to set `publishedAt`, at which point the
   * shifts become visible everywhere." 404s (never a silent no-op) if no matching unpublished
   * `AI_GENERATED` rows exist for this batch under this restaurant — covers both a genuinely
   * unknown/cross-tenant `draftBatchId` and one that was already published or expired by the
   * daily cleanup job.
   */
  async publishBatch(companyId: string, restaurantId: string, draftBatchId: string) {
    const result = await this.prisma.shift.updateMany({
      where: { companyId, restaurantId, draftBatchId, source: 'AI_GENERATED', publishedAt: null, isDeleted: false },
      data: { publishedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException();
    }
    // TDD §10's `shift.published` real-time emission is NOT wired here — `RealtimeModule` has
    // no gateway built yet; same flagged gap as `AiScheduleProcessor.runGenerate`'s
    // `schedule.ai_job.completed`.
    return { draftBatchId, publishedCount: result.count };
  }
}
