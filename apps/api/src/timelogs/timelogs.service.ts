import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  AlreadyClockedInException,
  AlreadyClockedOutException,
  BreakStateConflictException,
  InvalidPinException,
  NoOpenTimeLogException,
} from '@shift-tracker/exceptions';
import { CorrectTimeLogRequestDto } from '@shift-tracker/types';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { computePaidMinutes } from './payroll-adjustment.calculator';
import { PayrollPolicyResolver } from './payroll-policy-resolver';
import { WeeklyHourCapService } from './weekly-hour-cap.service';
import {
  REALTIME_EVENTS,
  type TimeLogUpdatedPayload,
  type TimeLogWeeklyCapAlertPayload,
} from '../realtime/realtime.events';

/**
 * TimeLogsService — TDD §8 (Payroll Adjustment Engine), §9 (Device Trust), §15.
 *
 * Every method here runs under an already-established tenant context: the kiosk punch
 * endpoints get it from `DeviceAuthGuard` (device token → `companyId`/`restaurantId`), the
 * admin-facing endpoints (`correct`, `history`, list) get it from `TenantGuard` (JWT). No
 * method here calls `runWithTenantContext` itself — that would be redundant with, and risk
 * contradicting, whichever guard already set it up for this request.
 */
@Injectable()
export class TimeLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policyResolver: PayrollPolicyResolver,
    private readonly eventEmitter: EventEmitter2,
    private readonly auditLogService: AuditLogService,
    private readonly restaurantsService: RestaurantsService,
    private readonly weeklyHourCapService: WeeklyHourCapService,
  ) {}

  /** TDD §10 — `timelog.updated` fires on every clock-in/out/break event. */
  private emitTimeLogUpdated(payload: TimeLogUpdatedPayload): void {
    this.eventEmitter.emit(REALTIME_EVENTS.TIMELOG_UPDATED, payload);
  }

  /** TDD §4.3 — cross-tenant access to an existing TimeLog returns 404, never 403. */
  async getById(timeLogId: string) {
    const timeLog = await this.prisma.timeLog.findUnique({ where: { id: timeLogId } });
    if (!timeLog) throw new NotFoundException();
    return timeLog;
  }

  async listByRestaurant(restaurantId: string, staffId?: string) {
    return this.prisma.timeLog.findMany({
      where: { restaurantId, ...(staffId ? { staffId } : {}) },
      orderBy: { clockInAt: 'desc' },
    });
  }

  /**
   * Looks up a Staff row and verifies both that it belongs to the given restaurant AND that
   * the given PIN matches (TDD §7.2/§9 — the PIN re-verifies the staff member's own identity
   * at every punch, distinct from the device token which only proves kiosk trust). A staff id
   * from another restaurant/company 404s (never 403) exactly like every other cross-tenant
   * lookup in this codebase; a wrong PIN for a real staff member in this restaurant is a 401
   * (`InvalidPinException`) since the staff row itself was legitimately found.
   */
  private async verifyStaffAndPin(staffId: string, restaurantId: string, pin: string) {
    const staff = await this.prisma.staff.findUnique({ where: { id: staffId } });
    if (!staff || staff.restaurantId !== restaurantId || staff.isDeleted) {
      throw new NotFoundException();
    }
    const pinMatches = await bcrypt.compare(pin, staff.pinHash);
    if (!pinMatches) {
      throw new InvalidPinException();
    }
    return staff;
  }

  /**
   * TDD §5's `POST /staff/:id/clock-in` — device-token guarded. Relies on the hand-edited
   * partial unique index `uniq_one_open_timelog_per_staff` (`prisma/migrations/
   * 20260908190000_add_timelog_open_shift_unique_index`) as the actual source of truth for
   * "at most one open TimeLog per staff member" — the Postgres unique violation (23505) is
   * caught here and mapped to `AlreadyClockedInException` (409), so two concurrent clock-ins
   * for the same staff member never both succeed, matching `double-clockin.e2e-spec.ts`'s
   * requirement.
   */
  async clockIn(staffId: string, restaurantId: string, companyId: string, deviceId: string, pin: string) {
    await this.verifyStaffAndPin(staffId, restaurantId, pin);

    try {
      const timeLog = await this.prisma.timeLog.create({
        data: {
          restaurantId,
          companyId,
          staffId,
          deviceId,
          clockInAt: new Date(),
        },
      });
      this.emitTimeLogUpdated({ restaurantId, staffId, timeLogId: timeLog.id });
      return timeLog;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AlreadyClockedInException();
      }
      throw error;
    }
  }

  /**
   * TDD §8.1/§8.2 — clock-out resolves the payroll policy (Restaurant overrides Company
   * entirely → Company → null), runs §8.1's `computePaidMinutes`, and stores the resolved
   * policy verbatim into `adjustmentPolicySnapshot` (not a reference — the policy row is
   * mutable, the snapshot must survive later edits).
   *
   * TDD §8.5 — in the same transaction, checks whether this clock-out pushes the staff
   * member's restaurant-local week-to-date paid minutes to/past `Staff.weeklyHourCap`. This is
   * a visibility signal only (`timelog.weekly_cap_alert` + an `AuditLog` row) — it never alters
   * `paidMinutes` or blocks the clock-out; the real computed value above is always what's
   * written and paid, per this project's "one real value, never hidden" principle.
   *
   * Unlike `clockIn` (protected by the DB-level `uniq_one_open_timelog_per_staff` partial
   * unique index), there is no unique index to fall back on here — the write is a plain
   * `UPDATE ... WHERE id = :id`, not an `INSERT`. Two racing clock-out requests (kiosk
   * double-tap, client retry) could otherwise both pass the `findFirst` above before either
   * commits, both independently compute payroll, and both fire a duplicate
   * `timelog.weekly_cap_alert` audit row/WS emit for the same real clock-out event. Guarded the
   * same way `EnrollmentCodeAlreadyConsumedException` guards enrollment-code redemption
   * (`devices.service.ts`): the update is an `updateMany` re-checking `clockOutAt IS NULL`, and
   * zero rows affected means a concurrent request already won — this request gets a 409
   * (`AlreadyClockedOutException`), not a duplicate write. This must run inside the same
   * transaction as the audit-log write so a request that loses the race never writes an audit
   * row for payroll data it didn't actually change.
   */
  async clockOut(staffId: string, restaurantId: string, companyId: string, pin: string) {
    const staff = await this.verifyStaffAndPin(staffId, restaurantId, pin);

    const openTimeLog = await this.prisma.timeLog.findFirst({
      where: { staffId, restaurantId, clockOutAt: null },
    });
    if (!openTimeLog) {
      throw new NoOpenTimeLogException();
    }

    const clockOutAt = new Date();
    const policy = await this.policyResolver.resolve(restaurantId, companyId);
    const { breakMinutes, paidMinutes } = computePaidMinutes({
      clockInAt: openTimeLog.clockInAt,
      clockOutAt,
      breakStartAt: openTimeLog.breakStartAt,
      breakEndAt: openTimeLog.breakEndAt,
      policy,
    });

    let capBreached = false;
    let weeklyHourCapHours: number | null = null;
    if (staff.weeklyHourCap !== null) {
      weeklyHourCapHours = staff.weeklyHourCap.toNumber();
      const restaurant = await this.restaurantsService.getById(restaurantId);
      const weekToDateMinutes = await this.weeklyHourCapService.getWeekToDatePaidMinutes(
        staffId,
        restaurant.timezone,
        openTimeLog.id,
      );
      const weeklyHourCapMinutes = weeklyHourCapHours * 60;
      capBreached = weekToDateMinutes + paidMinutes >= weeklyHourCapMinutes;
    }

    // TDD §13.3: the `TimeLog` write and its `AuditLog` row must commit or fail together. An
    // interactive transaction (rather than the array-form `$transaction` used elsewhere, e.g.
    // `AbandonedShiftProcessor`) is required here because whether the audit row should be
    // written at all depends on the race-guarded update's own result, known only once it runs.
    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.timeLog.updateMany({
        where: { id: openTimeLog.id, clockOutAt: null },
        data: {
          clockOutAt,
          breakMinutes,
          paidMinutes,
          // Nullable `Json?` field — Prisma requires the explicit `Prisma.DbNull` sentinel to
          // write a real SQL NULL (a bare `null` here is ambiguous/rejected at runtime).
          adjustmentPolicySnapshot: policy ? (policy as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        },
      });
      if (count === 0) {
        // Lost the race: someone else's clock-out already committed for this TimeLog. Throwing
        // here rolls back the transaction, so no audit row is written for a change this
        // request didn't actually make.
        throw new AlreadyClockedOutException();
      }

      if (capBreached) {
        await tx.auditLog.create({
          data: {
            companyId,
            restaurantId,
            actorUserId: null,
            action: 'timelog.weekly_cap_alert',
            entityType: 'TimeLog',
            entityId: openTimeLog.id,
            metadata: { staffId, weeklyHourCap: weeklyHourCapHours, paidMinutes } as never,
          },
        });
      }

      return tx.timeLog.findUniqueOrThrow({ where: { id: openTimeLog.id } });
    });

    this.emitTimeLogUpdated({ restaurantId, staffId, timeLogId: updated.id });
    if (capBreached) {
      this.eventEmitter.emit(REALTIME_EVENTS.TIMELOG_WEEKLY_CAP_ALERT, {
        restaurantId,
        staffId,
        timeLogId: updated.id,
      } satisfies TimeLogWeeklyCapAlertPayload);
    }
    return updated;
  }

  /**
   * TDD §5's `POST /staff/:id/break-start`. FDD's multi-break-shift support is explicitly out
   * of scope (product-owner escalation item, not decided here) — this codebase supports at
   * most one explicit break per open shift, so a second break-start on the same open TimeLog is
   * rejected rather than silently overwriting the first one's start time.
   */
  async breakStart(staffId: string, restaurantId: string, pin: string) {
    await this.verifyStaffAndPin(staffId, restaurantId, pin);

    const openTimeLog = await this.prisma.timeLog.findFirst({
      where: { staffId, restaurantId, clockOutAt: null },
    });
    if (!openTimeLog) {
      throw new NoOpenTimeLogException();
    }
    if (openTimeLog.breakStartAt) {
      throw new BreakStateConflictException('A break has already been started for this shift.');
    }

    const updated = await this.prisma.timeLog.update({
      where: { id: openTimeLog.id },
      data: { breakStartAt: new Date() },
    });
    this.emitTimeLogUpdated({ restaurantId, staffId, timeLogId: updated.id });
    return updated;
  }

  async breakEnd(staffId: string, restaurantId: string, pin: string) {
    await this.verifyStaffAndPin(staffId, restaurantId, pin);

    const openTimeLog = await this.prisma.timeLog.findFirst({
      where: { staffId, restaurantId, clockOutAt: null },
    });
    if (!openTimeLog) {
      throw new NoOpenTimeLogException();
    }
    if (!openTimeLog.breakStartAt) {
      throw new BreakStateConflictException('No break is currently in progress for this shift.');
    }
    if (openTimeLog.breakEndAt) {
      throw new BreakStateConflictException('The break for this shift has already ended.');
    }

    const updated = await this.prisma.timeLog.update({
      where: { id: openTimeLog.id },
      data: { breakEndAt: new Date() },
    });
    this.emitTimeLogUpdated({ restaurantId, staffId, timeLogId: updated.id });
    return updated;
  }

  /**
   * TDD §8.3 — `PATCH /timelogs/:id/correct`. `clockInAt`/`clockOutAt`/`breakStartAt`/
   * `breakEndAt` as originally recorded are never overwritten silently: the pre-correction row
   * is captured by `AuditLogInterceptor` (`captureBeforeModel: 'timeLog'`), not by this method —
   * this method's own job is just recomputing `breakMinutes`/`paidMinutes`/
   * `adjustmentPolicySnapshot` from the corrected times via the exact same §8.1 formula, and
   * re-resolving the policy fresh (not reusing the original snapshot — TDD §8.3: "writes the
   * new ... adjustmentPolicySnapshot").
   */
  async correct(timeLogId: string, dto: CorrectTimeLogRequestDto) {
    if (
      dto.clockInAt === undefined &&
      dto.clockOutAt === undefined &&
      dto.breakStartAt === undefined &&
      dto.breakEndAt === undefined
    ) {
      throw new BadRequestException('At least one of clockInAt/clockOutAt/breakStartAt/breakEndAt must be provided.');
    }

    const existing = await this.getById(timeLogId);

    const clockInAt = dto.clockInAt !== undefined ? new Date(dto.clockInAt) : existing.clockInAt;
    const clockOutAt = dto.clockOutAt !== undefined ? (dto.clockOutAt === null ? null : new Date(dto.clockOutAt)) : existing.clockOutAt;
    const breakStartAt =
      dto.breakStartAt !== undefined ? (dto.breakStartAt === null ? null : new Date(dto.breakStartAt)) : existing.breakStartAt;
    const breakEndAt = dto.breakEndAt !== undefined ? (dto.breakEndAt === null ? null : new Date(dto.breakEndAt)) : existing.breakEndAt;

    if (clockOutAt === null) {
      // Correction reopened the shift (clockOutAt cleared) — §8.1's formula requires a
      // clockOutAt to compute against; a still-open shift has no `paidMinutes` yet, same as a
      // freshly created one. This branch is only reached when `dto.clockOutAt !== undefined`
      // (see the `clockOutAt` derivation above), so `autoClosedAt` is always cleared here —
      // §8.4's revision note (2026-09-09): the manager has directly addressed the field the
      // safety-net job wrote, whether by reopening it or by supplying a real value, so the
      // "still needs correction" signal is resolved either way.
      return this.prisma.timeLog.update({
        where: { id: timeLogId },
        data: {
          clockInAt,
          clockOutAt: null,
          breakStartAt,
          breakEndAt,
          breakMinutes: null,
          paidMinutes: null,
          adjustmentPolicySnapshot: Prisma.DbNull,
          autoClosedAt: null,
        },
      });
    }

    const policy = await this.policyResolver.resolve(existing.restaurantId, existing.companyId);
    const { breakMinutes, paidMinutes } = computePaidMinutes({ clockInAt, clockOutAt, breakStartAt, breakEndAt, policy });

    return this.prisma.timeLog.update({
      where: { id: timeLogId },
      data: {
        clockInAt,
        clockOutAt,
        breakStartAt,
        breakEndAt,
        breakMinutes,
        paidMinutes,
        adjustmentPolicySnapshot: policy ? (policy as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        // §8.4's revision note (2026-09-09): only clear the live "still needs correction" flag
        // when this correction actually touched `clockOutAt` — a correction that only supplied
        // breakStartAt/breakEndAt leaves the synthetic 16h clock-out the safety-net job wrote
        // standing, uncorrected, so `autoClosedAt` must not be touched in that case. `undefined`
        // (not omitting the key) is safe here since Prisma's update `data` ignores `undefined`
        // fields.
        autoClosedAt: dto.clockOutAt !== undefined ? null : undefined,
      },
    });
  }

  /** TDD §8.3 — `GET /timelogs/:id/history`: this TimeLog's own AuditLog entries, newest first. */
  async getHistory(timeLogId: string) {
    await this.getById(timeLogId); // 404s a cross-tenant id before revealing any audit rows.
    return this.prisma.auditLog.findMany({
      where: { entityType: 'TimeLog', entityId: timeLogId },
      orderBy: { createdAt: 'desc' },
    });
  }
}
