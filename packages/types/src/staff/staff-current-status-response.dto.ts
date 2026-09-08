import { Exclude, Expose, Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { TimeLogResponseDto } from '../timelogs/timelog-response.dto';

/**
 * The three real punch states a staff member can be in, derived — never stored — the same way
 * the four punch endpoints already imply it (TDD §5's `GET /staff/:id/current-status` row,
 * §9's revision note): `CLOCKED_OUT` (no open `TimeLog`), `CLOCKED_IN` (open `TimeLog`, no open
 * break segment), `ON_BREAK` (open `TimeLog`, open break segment).
 */
export type StaffPunchStatus = 'CLOCKED_OUT' | 'CLOCKED_IN' | 'ON_BREAK';

export const STAFF_PUNCH_STATUS_VALUES: StaffPunchStatus[] = ['CLOCKED_OUT', 'CLOCKED_IN', 'ON_BREAK'];

/**
 * `GET /staff/:id/current-status` response (TDD §5/§9's revision note, product-owner decision
 * 2026-09-08). Exists solely so the kiosk can resync verified truth after a punch endpoint's
 * 409 `ALREADY_CLOCKED_IN` race, instead of guessing the resulting state client-side — see
 * TDD §9's revision note for the full rationale. `timeLog` is the same shape
 * (`TimeLogResponseDto`) the punch endpoints already return, `null` when `status` is
 * `CLOCKED_OUT` (there is no open TimeLog to describe), so the kiosk can reuse its existing
 * `deriveStatus`/elapsed-time logic verbatim rather than parsing a second, different shape.
 */
@Exclude()
export class StaffCurrentStatusResponseDto {
  @Expose()
  @ApiProperty()
  staffId!: string;

  @Expose()
  @ApiProperty({ enum: STAFF_PUNCH_STATUS_VALUES })
  status!: StaffPunchStatus;

  @Expose()
  @Type(() => TimeLogResponseDto)
  @ApiProperty({ type: () => TimeLogResponseDto, nullable: true })
  timeLog!: TimeLogResponseDto | null;
}
