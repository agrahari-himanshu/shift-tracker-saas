import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `GET /auth/mfa/status` (TDD §6.8) — lets the client find out whether MFA is enabled for the
 * current session's account after a fresh page load/session restore, without re-deriving it
 * from a login/refresh response the client may not have (or may have discarded). `enabled` is
 * exactly `UserMfa.enabledAt !== null` for the authenticated user — no schema/migration change
 * needed, this is a read of an already-existing field.
 */
@Exclude()
export class MfaStatusResponseDto {
  @Expose()
  @ApiProperty({ description: 'True once MFA enrollment has been confirmed (UserMfa.enabledAt is set) for this account.' })
  enabled!: boolean;
}
