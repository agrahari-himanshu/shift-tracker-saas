import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `POST /auth/mfa/challenge` (TDD §6.8) — the second step of login once `POST /auth/login`
 * has returned an `mfaChallengeToken`. Authenticated by the challenge token itself, not a JWT
 * bearer session — this endpoint has no prior session to be "authenticated" under. `code`
 * accepts either a 6-digit TOTP code or an unconsumed recovery code.
 */
export class MfaChallengeRequestDto {
  @ApiProperty({ description: 'Short-lived challenge token returned by POST /auth/login.' })
  @IsString()
  @MinLength(1)
  mfaChallengeToken!: string;

  @ApiProperty({ description: 'A valid 6-digit TOTP code or an unconsumed recovery code.' })
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  code!: string;
}
