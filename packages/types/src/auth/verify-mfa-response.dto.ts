import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `POST /auth/mfa/verify` response — the one-time-reveal batch of recovery codes (TDD §6.8),
 * same pattern as the invite-flow token (§6.4): shown exactly once, never re-displayable
 * (only bcrypt hashes are persisted).
 */
@Exclude()
export class VerifyMfaResponseDto {
  @Expose()
  @ApiProperty({ type: [String], description: 'One-time-reveal recovery codes. Store these securely — they cannot be shown again.' })
  recoveryCodes!: string[];

  @Expose()
  @ApiProperty()
  enabledAt!: Date;
}
