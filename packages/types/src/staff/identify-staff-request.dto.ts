import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * `POST /staff/identify` (TDD §5/§9) — device-token-gated PIN-to-staff resolution for the
 * kiosk clock-in flow. The device token alone establishes which restaurant to search within
 * (never accepted from the client body — TenantGuard-equivalent scoping done by
 * `DeviceAuthGuard`); this DTO only carries the PIN itself.
 */
export class IdentifyStaffRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({
    example: '1234',
    description: 'PIN entered on the kiosk (4-6 digits)',
  })
  pin!: string;
}
