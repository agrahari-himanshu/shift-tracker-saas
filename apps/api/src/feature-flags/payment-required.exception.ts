import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * TDD §7.3 — "Plan limit violations are HTTP 402, not 403." A plan-tiered entitlement cap being
 * hit is not an authorization failure (the caller IS allowed to use this endpoint — `RolesGuard`/
 * `@RequiresFeature()` already passed) and not abuse (that's `RateLimitExceededException`, 429);
 * it's "this company's current billing plan doesn't include enough of this," which is exactly
 * what 402 Payment Required communicates. Never inlined as a raw `HttpException` at a call site
 * — every plan-limit rejection in this codebase throws this one exception type.
 */
export class PaymentRequiredException extends HttpException {
  constructor(message: string) {
    super({ statusCode: HttpStatus.PAYMENT_REQUIRED, errorCode: 'PLAN_LIMIT_EXCEEDED', message }, HttpStatus.PAYMENT_REQUIRED);
  }
}
