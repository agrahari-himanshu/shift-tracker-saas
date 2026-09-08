import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * TDD §5/§7.2 (FDD) — shared body shape for all four kiosk punch endpoints
 * (`clock-in`/`clock-out`/`break-start`/`break-end`). `pin` re-verifies the staff member's
 * identity against `Staff.pinHash` at every punch (not just clock-in) — the kiosk device
 * carries the device credential (§9), the PIN carries the staff member's own identity. The
 * `restaurantId`/`companyId`/`deviceId` are always resolved server-side (from the device
 * token or the Staff row), never accepted from the client body.
 */
export class ClockPunchRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: '1234', description: "Staff member's PIN, re-verified at every punch." })
  pin!: string;
}
