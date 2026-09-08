import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Thrown when a request targets a suspended company (TDD §4.1).
 * Returns HTTP 403 Forbidden.
 */
export class CompanySuspendedException extends HttpException {
  constructor() {
    super('This company is suspended and cannot perform this action.', HttpStatus.FORBIDDEN);
  }
}
