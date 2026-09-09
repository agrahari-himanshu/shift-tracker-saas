import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CreateShiftRequestDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { PrismaService } from '../common/prisma/prisma.service';
import { REALTIME_EVENTS, type ShiftPublishedPayload } from '../realtime/realtime.events';

/**
 * ShiftsService — TDD §3/§5. Standard restaurant-scoped CRUD for `source=MANUAL` shifts;
 * `source=AI_GENERATED` draft/publish rows are written by `schedules-ai` (out of this module's
 * scope), not here.
 */
@Injectable()
export class ShiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * TDD §10 — `shift.published` fires "AI-generated batch published, or manual shift created/
   * edited." A `source=MANUAL` shift is published immediately on creation (see `create()`
   * below), so both `create` and `update` fire this event; `delete` is not one of the trigger
   * conditions TDD §10's event table names for `shift.published`, so it's deliberately left
   * unemitted here rather than extending that table on a guess.
   */
  private emitShiftPublished(payload: ShiftPublishedPayload): void {
    this.eventEmitter.emit(REALTIME_EVENTS.SHIFT_PUBLISHED, payload);
  }

  /** TDD §4.3 — cross-tenant access to an existing Shift returns 404, never 403. */
  async getById(shiftId: string) {
    const shift = await this.prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) throw new NotFoundException();
    return shift;
  }

  async listByRestaurant(restaurantId: string) {
    return this.prisma.shift.findMany({
      where: { restaurantId, isDeleted: false },
      orderBy: { startTime: 'asc' },
    });
  }

  /**
   * TDD §3/§5 — `staffId` must belong to the same restaurant; `endTime` must be after
   * `startTime`. Both validated server-side rather than trusted from the client.
   */
  async create(restaurantId: string, companyId: string, dto: CreateShiftRequestDto) {
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);
    this.assertValidRange(startTime, endTime);
    await this.assertStaffBelongsToRestaurant(dto.staffId, restaurantId);

    const shift = await this.prisma.shift.create({
      data: {
        restaurantId,
        companyId,
        staffId: dto.staffId,
        startTime,
        endTime,
        source: 'MANUAL',
        publishedAt: new Date(), // a manually-created shift is published immediately (§11's draft/publish flow only applies to AI_GENERATED batches)
      },
    });
    this.emitShiftPublished({ restaurantId, shiftIds: [shift.id] });
    return shift;
  }

  async update(shiftId: string, dto: UpdateShiftRequestDto) {
    const shift = await this.getById(shiftId);

    const startTime = dto.startTime !== undefined ? new Date(dto.startTime) : shift.startTime;
    const endTime = dto.endTime !== undefined ? new Date(dto.endTime) : shift.endTime;
    this.assertValidRange(startTime, endTime);

    if (dto.staffId !== undefined) {
      await this.assertStaffBelongsToRestaurant(dto.staffId, shift.restaurantId);
    }

    const updated = await this.prisma.shift.update({
      where: { id: shiftId },
      data: {
        ...(dto.staffId !== undefined && { staffId: dto.staffId }),
        startTime,
        endTime,
      },
    });
    this.emitShiftPublished({ restaurantId: updated.restaurantId, shiftIds: [updated.id] });
    return updated;
  }

  async delete(shiftId: string) {
    const shift = await this.getById(shiftId);
    await this.prisma.shift.update({ where: { id: shiftId }, data: { isDeleted: true } });
    return shift;
  }

  private assertValidRange(startTime: Date, endTime: Date) {
    if (!(endTime.getTime() > startTime.getTime())) {
      throw new BadRequestException('endTime must be after startTime.');
    }
  }

  private async assertStaffBelongsToRestaurant(staffId: string, restaurantId: string) {
    const staff = await this.prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff || staff.restaurantId !== restaurantId || staff.isDeleted) {
      throw new BadRequestException('staffId must belong to this restaurant.');
    }
  }
}
