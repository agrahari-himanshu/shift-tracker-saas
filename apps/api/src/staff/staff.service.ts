import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateStaffRequestDto, UpdateStaffRequestDto } from '@shift-tracker/types';
import { REALTIME_EVENTS, type StaffUpdatedPayload } from '../realtime/realtime.events';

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
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * TDD §10 — `staff.updated` fires on Staff CRUD in that restaurant. Emitted via
   * `EventEmitter2` (not a direct `RealtimeGateway` call) so this module never has to import
   * `realtime` — `RealtimeGateway` listens for this same event name (`REALTIME_EVENTS.
   * STAFF_UPDATED`) and re-broadcasts the identical thin payload to `restaurant:<restaurantId>`.
   */
  private emitStaffUpdated(payload: StaffUpdatedPayload): void {
    this.eventEmitter.emit(REALTIME_EVENTS.STAFF_UPDATED, payload);
  }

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

      this.emitStaffUpdated({ staffId: staff.id, restaurantId: staff.restaurantId });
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

      this.emitStaffUpdated({ staffId: updated.id, restaurantId: updated.restaurantId });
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

    this.emitStaffUpdated({ staffId: staff.id, restaurantId: staff.restaurantId });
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

  /**
   * `POST /staff/identify` (TDD §5/§9) — resolves which staff member(s) in a single restaurant
   * a kiosk-entered PIN belongs to. `pinHash` is bcrypt (salted per call, TDD §6), so this can't
   * be an indexed hash lookup: fetch every non-deleted staff row for the device's restaurant and
   * `bcrypt.compare` the entered PIN against each one, mirroring exactly the approach
   * `TimeLogsService.verifyStaffAndPin` already uses for a single known staff id. PIN
   * uniqueness is enforced per-restaurant at creation (`@@unique([restaurantId, pinHash])`), so
   * in the common case this resolves to zero or one match; it returns an array rather than a
   * single record because two different plaintext PINs can theoretically share a bcrypt hash
   * collision-free but the reverse (verifying membership) must never assume uniqueness that the
   * schema doesn't actually guarantee at the plaintext level.
   */
  async identifyByPin(restaurantId: string, pin: string) {
    const candidates = await this.prisma.staff.findMany({
      where: { restaurantId, isDeleted: false },
    });

    const matches: (typeof candidates)[number][] = [];
    for (const candidate of candidates) {
      if (await bcrypt.compare(pin, candidate.pinHash)) {
        matches.push(candidate);
      }
    }
    return matches;
  }

  /**
   * `GET /staff/:id/current-status` (TDD §5's API surface table, §9's revision note,
   * product-owner decision 2026-09-08) — resolves the resync gap where the kiosk's
   * `useTimeTracking` handled a `clock-in` 409 by asserting `CLOCKED_IN` locally without
   * checking whether a break had also started on the other device in the meantime. Derives
   * status from the same open-`TimeLog`/break-segment data the four punch endpoints
   * (`TimeLogsService`) already write — no separate status column exists or is needed:
   * `CLOCKED_OUT` (no open TimeLog), `CLOCKED_IN` (open TimeLog, no open break), `ON_BREAK`
   * (open TimeLog, open break segment). Verifies the staff row belongs to the device's own
   * `restaurantId` and 404s (never 403) otherwise, exactly like every other cross-tenant staff
   * lookup in this codebase (`getById`, `TimeLogsService.verifyStaffAndPin`).
   */
  async getCurrentStatus(staffId: string, restaurantId: string) {
    const staff = await this.prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff || staff.restaurantId !== restaurantId || staff.isDeleted) {
      throw new NotFoundException();
    }

    const openTimeLog = await this.prisma.timeLog.findFirst({
      where: { staffId, restaurantId, clockOutAt: null },
      include: { breaks: true },
    });

    if (!openTimeLog) {
      return { staffId, status: 'CLOCKED_OUT' as const, timeLog: null };
    }

    // "ON_BREAK" now means "this TimeLog has any Break row with breakEndAt IS NULL" (TDD §8.1
    // revision note, 2026-09-24 — multiple breaks per shift), not a single flat breakStartAt/
    // breakEndAt pair.
    const status = openTimeLog.breaks.some((b) => b.breakEndAt === null) ? ('ON_BREAK' as const) : ('CLOCKED_IN' as const);
    return { staffId, status, timeLog: openTimeLog };
  }
}
