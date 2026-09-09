import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../common/prisma/prisma.service';
import { GenerateAiScheduleRequestDto } from '@shift-tracker/types';
import { AiScheduleProcessor } from './ai-schedule.processor';
import { REALTIME_EVENTS } from '../realtime/realtime.events';

@Injectable()
export class SchedulesAiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiScheduleProcessor: AiScheduleProcessor,
    private readonly eventEmitter: EventEmitter2,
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
    // `updateMany` doesn't return the affected rows, but the `shift.published` payload needs
    // the actual `shiftIds` (TDD §10: thin IDs, not a count) — find-then-update in one
    // transaction so the id list and the publish are atomic with each other.
    const toPublish = await this.prisma.shift.findMany({
      where: { companyId, restaurantId, draftBatchId, source: 'AI_GENERATED', publishedAt: null, isDeleted: false },
      select: { id: true },
    });
    if (toPublish.length === 0) {
      throw new NotFoundException();
    }
    const shiftIds = toPublish.map((s) => s.id);

    await this.prisma.$transaction([
      this.prisma.shift.updateMany({
        where: { id: { in: shiftIds } },
        data: { publishedAt: new Date() },
      }),
    ]);

    this.eventEmitter.emit(REALTIME_EVENTS.SHIFT_PUBLISHED, { restaurantId, shiftIds });
    return { draftBatchId, publishedCount: shiftIds.length };
  }
}
