import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * TDD §18.2 — one row per `Staff`, summed over `TimeLog` rows with `clockInAt` in the
 * requested range. Every number here is `paidMinutes`/`breakMinutes` as already computed once
 * at clock-out (§8.1) and merely aggregated — this DTO never carries a recomputed value.
 */
@Exclude()
export class PayrollReportRowDto {
  @Expose()
  @ApiProperty()
  staffId!: string;

  @Expose()
  @ApiProperty()
  staffName!: string;

  @Expose()
  @ApiProperty()
  totalPaidMinutes!: number;

  @Expose()
  @ApiProperty()
  totalBreakMinutes!: number;

  @Expose()
  @ApiProperty()
  timeLogCount!: number;
}

/**
 * TDD §18.2/§18.3 — the JSON shape for `GET /restaurants/:id/reports/payroll`. The CSV export
 * endpoint streams the identical row set (same `ReportingService` query) so JSON and CSV can
 * never disagree — this DTO exists only for the JSON rendering, not a second data path.
 */
@Exclude()
export class PayrollReportResponseDto {
  @Expose()
  @ApiProperty()
  restaurantId!: string;

  @Expose()
  @ApiProperty()
  startDate!: string;

  @Expose()
  @ApiProperty()
  endDate!: string;

  @Expose()
  @Type(() => PayrollReportRowDto)
  @ApiProperty({ type: [PayrollReportRowDto] })
  rows!: PayrollReportRowDto[];
}
