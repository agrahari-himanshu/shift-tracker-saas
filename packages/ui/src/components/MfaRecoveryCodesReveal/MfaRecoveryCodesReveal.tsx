import { memo, useCallback, useState } from 'react';
import { Typography } from '@mui/material';
import { Button } from '../Button';
import { CodeGrid, CodeText, Root, Warning } from './MfaRecoveryCodesReveal.styles';

export interface MfaRecoveryCodesRevealProps {
  /** `VerifyMfaResponseDto.recoveryCodes` — shown exactly once (TDD §6.8). */
  recoveryCodes: string[];
}

/**
 * Pure (frontend TDD §3) — the one-time-reveal batch of recovery codes,
 * mirroring the invite-flow's one-time-token presentation: a prominent
 * "save these now" warning plus a copy-all affordance, never re-fetchable
 * after this render (the caller only ever has this data once, straight off
 * the `POST /auth/mfa/verify` response).
 */
export const MfaRecoveryCodesReveal = memo(function MfaRecoveryCodesReveal({
  recoveryCodes,
}: MfaRecoveryCodesRevealProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyAll = useCallback(() => {
    navigator.clipboard?.writeText(recoveryCodes.join('\n')).then(() => {
      setCopied(true);
    });
  }, [recoveryCodes]);

  return (
    <Root>
      <Warning variant="body2">
        Save these recovery codes now — they cannot be shown again. Each code can be used once
        in place of your authenticator app if you lose access to it.
      </Warning>
      <CodeGrid>
        {recoveryCodes.map((code) => (
          <CodeText key={code} variant="body1">
            {code}
          </CodeText>
        ))}
      </CodeGrid>
      <Button variant="text" onClick={handleCopyAll}>
        {copied ? 'Copied' : 'Copy all'}
      </Button>
      {copied ? (
        <Typography variant="caption" color="text.secondary">
          Copied to clipboard.
        </Typography>
      ) : null}
    </Root>
  );
});
