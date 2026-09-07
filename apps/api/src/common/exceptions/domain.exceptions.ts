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
