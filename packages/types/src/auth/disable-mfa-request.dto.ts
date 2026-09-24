import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `POST /auth/mfa/disable` (TDD §6.8) — requires re-authentication: current password AND a
 * valid TOTP or recovery code, never a bare toggle (FDD §7.4 access-symmetry). `code` accepts
 * either shape (6-digit TOTP or a longer recovery code); the service disambiguates.
 */
export class DisableMfaRequestDto {
  @ApiProperty({ description: "The account's current password." })
  @IsString()
  @MinLength(1)
  password!: string;

  @ApiProperty({ description: 'A valid 6-digit TOTP code or an unconsumed recovery code.' })
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  code!: string;
}
