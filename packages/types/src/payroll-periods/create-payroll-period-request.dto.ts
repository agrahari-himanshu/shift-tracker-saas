import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

/**
 * TDD §8.3 (2026-09-24 revision note) — request body for
 * `POST /restaurants/:id/payroll-periods` (backend-engineer's judgment call on how a
 * `PayrollPeriod` gets created — the TDD leaves the creation mechanism unspecified). Only
 * `periodStart`/`periodEnd` are carried in the body; `restaurantId` comes from the route param
 * and `companyId` is resolved server-side from the JWT/tenant context, same DTO invariant as
 * every other request DTO in this codebase (a client sending tenant identity in the body is
 * rejected by the global `ValidationPipe({ forbidNonWhitelisted: true })`, not silently
 * dropped).
 */
export class CreatePayrollPeriodRequestDto {
  @IsISO8601()
  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  periodStart!: string;

  @IsISO8601()
  @ApiProperty({ example: '2026-01-15T00:00:00.000Z' })
  periodEnd!: string;
}
