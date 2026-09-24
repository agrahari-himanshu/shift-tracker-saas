import { HttpException, HttpStatus } from '@nestjs/common';

/** TDD §4.1 — suspended company blocks its Owners/Managers/kiosks at TenantGuard, before any handler runs. */
export class CompanySuspendedException extends HttpException {
  constructor() {
    super({ statusCode: HttpStatus.FORBIDDEN, errorCode: 'COMPANY_SUSPENDED', message: 'This company is suspended.' }, HttpStatus.FORBIDDEN);
  }
}

/** TDD §6.5 — a company with zero owners is an orphaned tenant; this is never allowed. */
export class LastOwnerCannotBeRemovedException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.CONFLICT, errorCode: 'LAST_OWNER_CANNOT_BE_REMOVED', message: 'Cannot remove the last remaining owner of a company.' },
      HttpStatus.CONFLICT,
    );
  }
}

/** BILLING_FDD §8 / TDD §7.3 — a plan-limit violation is a billing condition, not an authorization one: 402. */
export class PlanLimitExceededException extends HttpException {
  constructor(message = 'Plan limit exceeded.') {
    super({ statusCode: HttpStatus.PAYMENT_REQUIRED, errorCode: 'PLAN_LIMIT_EXCEEDED', message }, HttpStatus.PAYMENT_REQUIRED);
  }
}

export class InviteExpiredOrConsumedException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.BAD_REQUEST, errorCode: 'INVITE_EXPIRED_OR_CONSUMED', message: 'This invite link is no longer valid.' },
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class TokenExpiredOrConsumedException extends HttpException {
  constructor(message = 'This link has expired or was already used.') {
    super({ statusCode: HttpStatus.BAD_REQUEST, errorCode: 'TOKEN_EXPIRED_OR_CONSUMED', message }, HttpStatus.BAD_REQUEST);
  }
}

/** TDD §9 (Device Trust) — the enrollment code doesn't match any issued code at all. */
export class EnrollmentCodeInvalidException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.NOT_FOUND, errorCode: 'ENROLLMENT_CODE_INVALID', message: 'This enrollment code is not valid.' },
      HttpStatus.NOT_FOUND,
    );
  }
}

/** TDD §9 — a real (found) code whose 10-minute single-use window has passed. */
export class EnrollmentCodeExpiredException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.BAD_REQUEST, errorCode: 'ENROLLMENT_CODE_EXPIRED', message: 'This enrollment code has expired.' },
      HttpStatus.BAD_REQUEST,
    );
  }
}

/**
 * TDD §9 — thrown either when the pre-check finds `consumedAt` already set, or when the
 * transaction's optimistic `UPDATE ... WHERE "consumedAt" IS NULL` affects zero rows because a
 * concurrent request won the race first. 409, not 400 — the code was real, someone just got
 * there first.
 */
export class EnrollmentCodeAlreadyConsumedException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.CONFLICT, errorCode: 'ENROLLMENT_CODE_ALREADY_CONSUMED', message: 'This enrollment code has already been redeemed.' },
      HttpStatus.CONFLICT,
    );
  }
}

/** TDD §9/FDD §7.3 — device token signature was valid but the device row is revoked. */
export class DeviceRevokedException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.UNAUTHORIZED, errorCode: 'DEVICE_REVOKED', message: 'This device has been revoked.' },
      HttpStatus.UNAUTHORIZED,
    );
  }
}

/** TDD §9 — signature valid but the token doesn't resolve to a live, matching Device row. */
export class InvalidDeviceTokenException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.UNAUTHORIZED, errorCode: 'INVALID_DEVICE_TOKEN', message: 'Invalid device token.' },
      HttpStatus.UNAUTHORIZED,
    );
  }
}

/**
 * TDD §3/§5/§15 (`double-clockin.e2e-spec.ts`) — the staff member already has an open `TimeLog`
 * (`clockOutAt IS NULL`). Thrown either from a pre-check or by catching the Postgres unique
 * violation on `uniq_one_open_timelog_per_staff` when two concurrent clock-ins race — the DB
 * constraint is the actual source of truth, not just application-level sequencing.
 */
export class AlreadyClockedInException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.CONFLICT, errorCode: 'ALREADY_CLOCKED_IN', message: 'This staff member already has an open shift.' },
      HttpStatus.CONFLICT,
    );
  }
}

/** TDD §8/§9 — clock-out/break-start/break-end attempted with no open `TimeLog` for this staff member. */
export class NoOpenTimeLogException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.NOT_FOUND, errorCode: 'NO_OPEN_TIMELOG', message: 'No open shift found for this staff member.' },
      HttpStatus.NOT_FOUND,
    );
  }
}

/**
 * TDD §8 — thrown when a clock-out's optimistic `clockOutAt IS NULL` re-check (guarding the
 * `findFirst`-then-`update` race the same way `EnrollmentCodeAlreadyConsumedException` guards
 * enrollment-code redemption) finds the open `TimeLog` was already closed by a concurrent
 * request. 409, not a duplicate write/audit/emit for the same real clock-out event.
 */
export class AlreadyClockedOutException extends HttpException {
  constructor() {
    super(
      { statusCode: HttpStatus.CONFLICT, errorCode: 'ALREADY_CLOCKED_OUT', message: 'This shift has already been clocked out.' },
      HttpStatus.CONFLICT,
    );
  }
}

/** TDD §8 — break-start called while a break is already open (breakStartAt set, breakEndAt null), or break-end called with no break open. */
export class BreakStateConflictException extends HttpException {
  constructor(message: string) {
    super({ statusCode: HttpStatus.CONFLICT, errorCode: 'BREAK_STATE_CONFLICT', message }, HttpStatus.CONFLICT);
  }
}

/** TDD §7.2/§9 — the PIN entered does not match `Staff.pinHash` for the given staff member. */
export class InvalidPinException extends HttpException {
  constructor() {
    super({ statusCode: HttpStatus.UNAUTHORIZED, errorCode: 'INVALID_PIN', message: 'Incorrect PIN.' }, HttpStatus.UNAUTHORIZED);
  }
}

/**
 * TDD §8.3 (2026-09-24 revision note) — `PATCH /timelogs/:id/correct` refuses a correction
 * against a `TimeLog` whose `clockInAt` falls inside a `PayrollPeriod` that is currently
 * `LOCKED`. 409, not 403/400 — the request is well-formed and the actor is authorized to
 * correct TimeLogs in general; it's the *period's own state* that conflicts with this write,
 * same "real condition, not an authorization one" reasoning as `AlreadyClockedOutException`/
 * `EnrollmentCodeAlreadyConsumedException`. The only way past this is the explicit
 * `POST /payroll-periods/:id/reopen` workflow — never a silent bypass.
 */
export class PayrollPeriodLockedException extends HttpException {
  constructor() {
    super(
      {
        statusCode: HttpStatus.CONFLICT,
        errorCode: 'PAYROLL_PERIOD_LOCKED',
        message: 'This TimeLog falls within a locked payroll period and cannot be corrected until the period is reopened.',
      },
      HttpStatus.CONFLICT,
    );
  }
}
