import { memo, useCallback, useState } from 'react';
import { Typography } from '@mui/material';
import { Button } from '../Button';
import { CopyRow, Root, SecretText } from './MfaSecretReveal.styles';

export interface MfaSecretRevealProps {
  /** `EnrollMfaResponseDto.secret` — base32 TOTP secret, shown once (TDD §6.8). */
  secret: string;
  label?: string;
}

/** Groups a base32 secret into 4-character chunks — the common manual-entry
 * convention for authenticator apps (e.g. `JBSW Y3DP EHPK 3PXP`). */
function chunk(secret: string): string {
  return secret.replace(/\s/g, '').match(/.{1,4}/g)?.join(' ') ?? secret;
}

/**
 * Pure (frontend TDD §3) — manual-entry fallback for `MfaQrCode`: the raw
 * secret, chunked for readability, plus a copy-to-clipboard affordance.
 * `navigator.clipboard` write is the only "side effect" here, bounded to a
 * button click, same allowance `EnrollmentCodeDisplay` takes for its ticking
 * countdown (frontend TDD §3's pure-component contract).
 */
export const MfaSecretReveal = memo(function MfaSecretReveal({
  secret,
  label = 'Or enter this code manually',
}: MfaSecretRevealProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard?.writeText(secret).then(() => {
      setCopied(true);
    });
  }, [secret]);

  return (
    <Root>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <CopyRow>
        <SecretText variant="body1">{chunk(secret)}</SecretText>
        <Button variant="text" onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </CopyRow>
    </Root>
  );
});
