import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `POST /staff/identify` response — TDD §5/§9. Deliberately a minimal DTO (id/name only, not
 * `StaffResponseDto`) — a kiosk PIN-identify screen has no business reason to see
 * `weeklyHourCap`/`employmentDetails`, and default-deny (`@Exclude()` at class level) means a
 * new field added to the `Staff` model never leaks here by accident.
 */
@Exclude()
export class StaffIdentifyResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  name!: string;
}
