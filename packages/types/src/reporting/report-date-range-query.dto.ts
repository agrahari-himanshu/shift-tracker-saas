import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

/**
 * TDD §18.2 — query params for both `GET /restaurants/:id/reports/payroll` and its
 * `/export.csv` sibling. `startDate`/`endDate` are validated as well-formed ISO 8601 here
 * (the global `ValidationPipe({ transform: true })` applies to query params, not just bodies —
 * see TDD §13); the 1-year range cap itself is a cross-field check that `class-validator`
 * decorators alone can't express cleanly, so `ReportingService.parseAndValidateRange` enforces
 * it as a `BadRequestException` once both fields are known to be real dates (same
 * decorator-vs-service-level split already used by `CorrectTimeLogRequestDto`).
 */
export class ReportDateRangeQueryDto {
  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  @IsISO8601()
  startDate!: string;

  @ApiProperty({ example: '2026-01-31T23:59:59.999Z' })
  @IsISO8601()
  endDate!: string;
}
