import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * `POST /restaurants/:restaurantId/staff/:staffId/erase` and `POST /users/me/erase` — FDD/TDD
 * §8.2. Unlike a normal DELETE, this is a one-way, irreversible action distinct from
 * `isDeleted` — `reason` is required so the audit row this produces (`staff.erased`/
 * `user.erased`) is never a bare "something happened" entry, same discipline TDD §8.3 already
 * requires of manual `TimeLog` corrections.
 */
export class EraseSubjectRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'Staff member requested erasure under GDPR Art. 17; verified via owner.' })
  reason!: string;
}
