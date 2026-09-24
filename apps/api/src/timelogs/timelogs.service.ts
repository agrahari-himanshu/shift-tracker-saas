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
  PayrollPeriodLockedException,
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
    const timeLog = await this.prisma.timeLog.findUnique({ where: { id: timeLogId }, include: { breaks: true } });
    if (!timeLog) throw new NotFoundException();
    return timeLog;
  }

  async listByRestaurant(restaurantId: string, staffId?: string) {
    return this.prisma.timeLog.findMany({
      where: { restaurantId, ...(staffId ? { staffId } : {}) },
      orderBy: { clockInAt: 'desc' },
      include: { breaks: true },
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
        include: { breaks: true },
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
      include: { breaks: true },
    });
    if (!openTimeLog) {
      throw new NoOpenTimeLogException();
    }

    const clockOutAt = new Date();
    const policy = await this.policyResolver.resolve(restaurantId, companyId);
    const { breakMinutes, paidMinutes } = computePaidMinutes({
      clockInAt: openTimeLog.clockInAt,
      clockOutAt,
      breaks: openTimeLog.breaks,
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

      return tx.timeLog.findUniqueOrThrow({ where: { id: openTimeLog.id }, include: { breaks: true } });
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
   * TDD §5's `POST /staff/:id/break-start`. "Multiple breaks per shift" is now in scope (FDD
   * §3/§4.2/§6, TDD §3's `Break` model, revision-noted 2026-09-24) — a break-start creates a
   * new `Break` row rather than writing a flat pair onto `TimeLog`. A second break-start is
   * only rejected while a previous break is still open (no `breakEndAt` yet) — that's still a
   * genuine state conflict (you can't start a second break before ending the first), not a
   * multi-break restriction.
   */
  async breakStart(staffId: string, restaurantId: string, pin: string) {
    await this.verifyStaffAndPin(staffId, restaurantId, pin);

    const openTimeLog = await this.prisma.timeLog.findFirst({
      where: { staffId, restaurantId, clockOutAt: null },
      include: { breaks: { orderBy: { breakStartAt: 'desc' }, take: 1 } },
    });
    if (!openTimeLog) {
      throw new NoOpenTimeLogException();
    }
    const [mostRecentBreak] = openTimeLog.breaks;
    if (mostRecentBreak && mostRecentBreak.breakEndAt === null) {
      throw new BreakStateConflictException('A break has already been started for this shift.');
    }

    await this.prisma.break.create({
      data: { timeLogId: openTimeLog.id, breakStartAt: new Date() },
    });
    const updated = await this.prisma.timeLog.findUniqueOrThrow({
      where: { id: openTimeLog.id },
      include: { breaks: true },
    });
    this.emitTimeLogUpdated({ restaurantId, staffId, timeLogId: updated.id });
    return updated;
  }

  async breakEnd(staffId: string, restaurantId: string, pin: string) {
    await this.verifyStaffAndPin(staffId, restaurantId, pin);

    const openTimeLog = await this.prisma.timeLog.findFirst({
      where: { staffId, restaurantId, clockOutAt: null },
      include: { breaks: { orderBy: { breakStartAt: 'desc' }, take: 1 } },
    });
    if (!openTimeLog) {
      throw new NoOpenTimeLogException();
    }
    const [mostRecentBreak] = openTimeLog.breaks;
    if (!mostRecentBreak) {
      throw new BreakStateConflictException('No break is currently in progress for this shift.');
    }
    if (mostRecentBreak.breakEndAt !== null) {
      throw new BreakStateConflictException('The break for this shift has already ended.');
    }

    await this.prisma.break.update({
      where: { id: mostRecentBreak.id },
      data: { breakEndAt: new Date() },
    });
    const updated = await this.prisma.timeLog.findUniqueOrThrow({
      where: { id: openTimeLog.id },
      include: { breaks: true },
    });
    this.emitTimeLogUpdated({ restaurantId, staffId, timeLogId: updated.id });
    return updated;
  }

  /**
   * TDD §8.3 — `PATCH /timelogs/:id/correct`. `clockInAt`/`clockOutAt`/`breaks` as originally
   * recorded are never overwritten silently: the pre-correction row (including its prior
   * `Break` rows) is captured by `AuditLogInterceptor` (`captureBeforeModel: 'timeLog'`), not by
   * this method — this method's own job is just recomputing `breakMinutes`/`paidMinutes`/
   * `adjustmentPolicySnapshot` from the corrected times/breaks via the exact same §8.1 formula,
   * and re-resolving the policy fresh (not reusing the original snapshot — TDD §8.3: "writes the
   * new ... adjustmentPolicySnapshot").
   *
   * *Revision note (2026-09-24):* `breaks`, when supplied, is a **full replacement** of the
   * `TimeLog`'s `Break` rows — existing rows are deleted and the supplied set inserted, inside
   * the same transaction as the recomputation/update (not a per-`Break`-id patch), per §8.3's
   * 2026-09-24 revision note. `autoClosedAt` is unaffected by a breaks-only correction — it only
   * clears when `dto.clockOutAt !== undefined`, unchanged from §8.4's existing rule.
   *
   * *Revision note (2026-09-24, payroll period locking):* before any of the above runs, this
   * resolves whether a `PayrollPeriod` covering this `TimeLog`'s `clockInAt` exists for its
   * restaurant and is `LOCKED`. If so, the correction is refused (409, `PayrollPeriodLockedException`)
   * — never silently applied — same fail-closed default as TDD §4.1. This query goes through
   * the normal tenant-scoped `PrismaService` (the ambient tenant context is already established
   * by `TenantGuard` for this admin-facing route), not a raw query. Only `LOCKED` blocks; `OPEN`
   * or no covering period at all is unaffected.
   */
  async correct(timeLogId: string, dto: CorrectTimeLogRequestDto) {
    const existing = await this.getById(timeLogId);

    const lockedPeriod = await this.prisma.payrollPeriod.findFirst({
      where: {
        restaurantId: existing.restaurantId,
        periodStart: { lte: existing.clockInAt },
        periodEnd: { gte: existing.clockInAt },
        status: 'LOCKED',
      },
    });
    if (lockedPeriod) {
      throw new PayrollPeriodLockedException();
    }

    if (dto.clockInAt === undefined && dto.clockOutAt === undefined && dto.breaks === undefined) {
      throw new BadRequestException('At least one of clockInAt/clockOutAt/breaks must be provided.');
    }

    const clockInAt = dto.clockInAt !== undefined ? new Date(dto.clockInAt) : existing.clockInAt;
    const clockOutAt = dto.clockOutAt !== undefined ? (dto.clockOutAt === null ? null : new Date(dto.clockOutAt)) : existing.clockOutAt;

    // Policy resolution is a read against a model this correction never writes to, so it's safe
    // to resolve ahead of the transaction below (matching how `clockOut` resolves it before its
    // own transaction) — only needed when we'll actually recompute (clockOutAt !== null).
    const policy = clockOutAt !== null ? await this.policyResolver.resolve(existing.restaurantId, existing.companyId) : null;

    // TDD §8.3 (2026-09-24 revision note): the `Break` replacement and the recomputation/update
    // it feeds must commit or fail together — a crash between "deleted the old breaks" and
    // "wrote the recomputed paidMinutes" can never leave the row's breaks and its computed
    // minutes out of sync.
    return this.prisma.$transaction(async (tx) => {
      if (dto.breaks !== undefined) {
        await tx.break.deleteMany({ where: { timeLogId } });
        if (dto.breaks.length > 0) {
          await tx.break.createMany({
            data: dto.breaks.map((b) => ({
              timeLogId,
              breakStartAt: new Date(b.breakStartAt),
              breakEndAt: b.breakEndAt !== undefined ? new Date(b.breakEndAt) : null,
            })),
          });
        }
      }

      const breaksForComputation = dto.breaks !== undefined ? await tx.break.findMany({ where: { timeLogId } }) : existing.breaks;

      if (clockOutAt === null) {
        // Correction reopened the shift (clockOutAt cleared) — §8.1's formula requires a
        // clockOutAt to compute against; a still-open shift has no `paidMinutes` yet, same as a
        // freshly created one. This branch is only reached when `dto.clockOutAt !== undefined`
        // (see the `clockOutAt` derivation above), so `autoClosedAt` is always cleared here —
        // §8.4's revision note (2026-09-09): the manager has directly addressed the field the
        // safety-net job wrote, whether by reopening it or by supplying a real value, so the
        // "still needs correction" signal is resolved either way.
        return tx.timeLog.update({
          where: { id: timeLogId },
          data: {
            clockInAt,
            clockOutAt: null,
            breakMinutes: null,
            paidMinutes: null,
            adjustmentPolicySnapshot: Prisma.DbNull,
            autoClosedAt: null,
          },
          include: { breaks: true },
        });
      }

      const { breakMinutes, paidMinutes } = computePaidMinutes({ clockInAt, clockOutAt, breaks: breaksForComputation, policy });

      return tx.timeLog.update({
        where: { id: timeLogId },
        data: {
          clockInAt,
          clockOutAt,
          breakMinutes,
          paidMinutes,
          adjustmentPolicySnapshot: policy ? (policy as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
          // §8.4's revision note (2026-09-09): only clear the live "still needs correction" flag
          // when this correction actually touched `clockOutAt` — `undefined` (not omitting the
          // key) is safe here since Prisma's update `data` ignores `undefined` fields. A
          // breaks-only correction (§8.3's 2026-09-24 revision note) must NOT clear it.
          autoClosedAt: dto.clockOutAt !== undefined ? null : undefined,
        },
        include: { breaks: true },
      });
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
