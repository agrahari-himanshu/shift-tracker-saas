import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateStaffRequestDto, UpdateStaffRequestDto } from '@shift-tracker/types';

/**
 * TDD §6: PIN hashing bcrypt cost factor 8 (deliberately lower than passwords' cost 12
 * because kiosk clock-in is high-frequency, latency-sensitive; target p95 < 150ms).
 * Brute-forcing is separately mitigated by per-restaurant PIN-attempt rate limiting.
 */
const PIN_BCRYPT_COST = 8;

/**
 * Decimal conversion: Prisma stores as Decimal, we need number/string for DTOs.
 */
function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  if (value && typeof value === 'object' && 'toNumber' in value) {
    return (value as { toNumber(): number }).toNumber();
  }
  return null;
}

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * TDD §5: Cross-restaurant staff access returns 404, not 403.
   * The tenant-scoped Prisma middleware ensures this implicitly.
   */
  async getById(staffId: string) {
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
    });
    if (!staff) throw new NotFoundException();
    return staff;
  }

  /**
   * List all staff for the current company + restaurant (tenant-scoped).
   * Tenant scoping via Prisma middleware applies to restaurantId filter too.
   */
  async listByRestaurant(restaurantId: string) {
    return this.prisma.staff.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * TDD §5: Create staff with PIN hashing (cost-8, TDD §6).
   * PIN uniqueness is per-restaurant (schema has @@unique([restaurantId, pinHash])).
   * If PIN already exists in this restaurant, Prisma throws Unique violation → convert to 409.
   */
  async create(restaurantId: string, companyId: string, dto: CreateStaffRequestDto) {
    // Hash the PIN (cost-8, per TDD §6)
    const pinHash = await bcrypt.hash(dto.pin, PIN_BCRYPT_COST);

    try {
      const staff = await this.prisma.staff.create({
        data: {
          restaurantId,
          companyId,
          name: dto.name,
          pinHash,
          weeklyHourCap: dto.weeklyHourCap ? new Prisma.Decimal(dto.weeklyHourCap) : null,
          employmentDetails: (dto.employmentDetails ?? null) as Prisma.InputJsonValue,
        },
      });

      return staff;
    } catch (error: any) {
      // Prisma P2002 is unique constraint violation — PIN already exists for this restaurant
      if (error?.code === 'P2002' && error?.meta?.target?.includes('pinHash')) {
        throw new ConflictException('PIN already exists for this restaurant');
      }
      throw error;
    }
  }

  /**
   * TDD §5: Update staff details. PIN can be updated (re-hashed).
   * All fields except restaurantId/companyId are optional.
   */
  async update(staffId: string, dto: UpdateStaffRequestDto) {
    const staff = await this.getById(staffId);

    const updateData: any = {
      ...(dto.name && { name: dto.name }),
      ...(dto.weeklyHourCap !== undefined && { weeklyHourCap: dto.weeklyHourCap ? new Prisma.Decimal(dto.weeklyHourCap) : null }),
      ...(dto.employmentDetails !== undefined && { employmentDetails: (dto.employmentDetails ?? null) as Prisma.InputJsonValue }),
    };

    // If PIN is being updated, hash it
    if (dto.pin) {
      updateData.pinHash = await bcrypt.hash(dto.pin, PIN_BCRYPT_COST);
    }

    try {
      const updated = await this.prisma.staff.update({
        where: { id: staffId },
        data: updateData,
      });

      return updated;
    } catch (error: any) {
      // Prisma P2002 is unique constraint violation — new PIN already exists in this restaurant
      if (error?.code === 'P2002' && error?.meta?.target?.includes('pinHash')) {
        throw new ConflictException('PIN already exists for this restaurant');
      }
      throw error;
    }
  }

  /**
   * TDD §5: Delete staff (soft-delete via isDeleted flag).
   */
  async delete(staffId: string) {
    const staff = await this.getById(staffId);

    await this.prisma.staff.update({
      where: { id: staffId },
      data: { isDeleted: true },
    });

    return staff;
  }

  /**
   * Utility: compare PIN against stored hash (for kiosk clock-in, future Phase 5).
   * Used by kiosk endpoints to verify a staff member's PIN before creating a TimeLog.
   */
  async verifyPin(staffId: string, pin: string): Promise<boolean> {
    const staff = await this.getById(staffId);
    return bcrypt.compare(pin, staff.pinHash);
  }
}
