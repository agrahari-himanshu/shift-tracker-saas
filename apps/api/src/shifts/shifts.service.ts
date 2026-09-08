import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateShiftRequestDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { PrismaService } from '../common/prisma/prisma.service';

/**
 * ShiftsService — TDD §3/§5. Standard restaurant-scoped CRUD for `source=MANUAL` shifts;
 * `source=AI_GENERATED` draft/publish rows are written by `schedules-ai` (out of this module's
 * scope), not here.
 */
@Injectable()
export class ShiftsService {
  constructor(private readonly prisma: PrismaService) {}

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

    return this.prisma.shift.create({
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
  }

  async update(shiftId: string, dto: UpdateShiftRequestDto) {
    const shift = await this.getById(shiftId);

    const startTime = dto.startTime !== undefined ? new Date(dto.startTime) : shift.startTime;
    const endTime = dto.endTime !== undefined ? new Date(dto.endTime) : shift.endTime;
    this.assertValidRange(startTime, endTime);

    if (dto.staffId !== undefined) {
      await this.assertStaffBelongsToRestaurant(dto.staffId, shift.restaurantId);
    }

    return this.prisma.shift.update({
      where: { id: shiftId },
      data: {
        ...(dto.staffId !== undefined && { staffId: dto.staffId }),
        startTime,
        endTime,
      },
    });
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
