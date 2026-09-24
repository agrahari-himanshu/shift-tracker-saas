import { Exclude, Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

/**
 * `POST /auth/mfa/enroll` response (TDD §6.8) — the one-time-reveal moment for the raw TOTP
 * secret, same pattern as the invite-flow token (§6.4): this is the only response that ever
 * carries `secret` in the clear. `otpauthUri` is the standard `otpauth://totp/...` URI (RFC
 * 6238 / Google Authenticator format) for the frontend to render as a QR code client-side.
 */
@Exclude()
export class EnrollMfaResponseDto {
  @Expose()
  @ApiProperty({ description: 'Base32 TOTP secret — shown once; also embedded in otpauthUri.' })
  secret!: string;

  @Expose()
  @ApiProperty({ description: 'otpauth://totp/... URI for client-side QR code rendering.' })
  otpauthUri!: string;
}
