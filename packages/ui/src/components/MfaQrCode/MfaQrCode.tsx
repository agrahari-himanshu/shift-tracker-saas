import { memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Root } from './MfaQrCode.styles';

export interface MfaQrCodeProps {
  /** `EnrollMfaResponseDto.otpauthUri` — an `otpauth://totp/...` URI (TDD §6.8). */
  otpauthUri: string;
  size?: number;
}

/**
 * Pure (frontend TDD §3) — renders the enrollment `otpauthUri` as a scannable
 * QR code. No context, no fetching: the caller (an enrollment View) owns
 * calling `POST /auth/mfa/enroll` and passes the resulting URI down as a prop.
 * Shared via `packages/ui` (§3.1) since both `web-admin` and `web-platform`
 * need identical MFA enrollment UX.
 */
export const MfaQrCode = memo(function MfaQrCode({ otpauthUri, size = 200 }: MfaQrCodeProps) {
  return (
    <Root>
      <QRCodeSVG value={otpauthUri} size={size} includeMargin level="M" />
    </Root>
  );
});
