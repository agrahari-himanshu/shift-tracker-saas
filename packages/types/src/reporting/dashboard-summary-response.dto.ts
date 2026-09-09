import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * TDD §18.2 — `GET /companies/:id/reports/dashboard`'s summary counters backing `StatTile`s.
 * Each counter is a cheap `count()`/`groupBy` over existing rows, never a payroll computation:
 *
 * - `openShiftCount`: published, non-deleted `Shift` rows currently in progress
 *   (`startTime <= now <= endTime`) — "who's scheduled to be on right now."
 * - `openTimeLogCount`: non-deleted `TimeLog` rows with `clockOutAt IS NULL` — "who's actually
 *   clocked in right now." Deliberately distinct from `openShiftCount` (schedule vs. reality).
 * - `pendingCorrectionCount`: non-deleted `TimeLog` rows with `autoClosedAt IS NOT NULL` (TDD
 *   §8.4's exact signal that a row still needs a manual correction).
 * - `activeStaffCount`: non-deleted `Staff` rows.
 */
@Exclude()
export class DashboardSummaryResponseDto {
  @Expose()
  @ApiProperty()
  companyId!: string;

  @Expose()
  @ApiProperty()
  openShiftCount!: number;

  @Expose()
  @ApiProperty()
  openTimeLogCount!: number;

  @Expose()
  @ApiProperty()
  pendingCorrectionCount!: number;

  @Expose()
  @ApiProperty()
  activeStaffCount!: number;
}
