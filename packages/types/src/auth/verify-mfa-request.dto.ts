import { IsString, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** `POST /auth/mfa/verify` (TDD §6.8) — confirms enrollment with the first TOTP code. */
export class VerifyMfaRequestDto {
  @ApiProperty({ description: '6-digit TOTP code from the authenticator app.' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit numeric TOTP code' })
  code!: string;
}
