import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

/**
 * TDD §9 (Device Trust) — `POST /devices/enrollment-codes` (OWNER/MANAGER, authenticated).
 * `companyId` is never accepted here — it's resolved server-side from the JWT by
 * `TenantGuard`. `restaurantId` identifies which restaurant's kiosk is being enrolled.
 */
export class GenerateEnrollmentCodeRequestDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ description: 'Restaurant the enrolled device will belong to.' })
  restaurantId!: string;
}
