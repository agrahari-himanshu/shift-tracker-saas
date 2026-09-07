import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button } from '@shift-tracker/ui';
import { Root } from './VerificationBanner.styles';

export interface VerificationBannerProps {
  isSending: boolean;
  justSent?: boolean;
  onResend: () => void;
}

/**
 * Persistent, non-blocking banner (US-F1.3) prompting an unverified user to check
 * their email, with a resend action. Pure: whether to render this at all, and the
 * `user.emailVerifiedAt` read that decides that, live one layer up in
 * `AdminShellView` — this component only knows isSending/justSent/onResend.
 */
export const VerificationBanner = memo(function VerificationBanner({
  isSending,
  justSent = false,
  onResend,
}: VerificationBannerProps) {
  return (
    <Root>
      <Typography variant="body2">
        {justSent ? 'Verification email sent — check your inbox.' : 'Please verify your email address.'}
      </Typography>
      <Button variant="text" color="inherit" disabled={isSending} onClick={onResend}>
        Resend
      </Button>
    </Root>
  );
});
