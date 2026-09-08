import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

/**
 * TDD §9 — `POST /devices/redeem`, the one unauthenticated write this system allows on
 * `Device` (FDD §7.3 step 2). Only the code travels in the body — `companyId`/`restaurantId`
 * are resolved server-side from the `DeviceEnrollmentCode` row the code identifies, never
 * accepted from an unauthenticated caller.
 */
export class RedeemEnrollmentCodeRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ description: 'The 6-digit single-use enrollment code shown on the manager device.' })
  code!: string;
}
