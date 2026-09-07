import { ReactNode, useCallback, useState } from 'react';
import { AppShell } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { VerificationBanner } from '../../components/VerificationBanner';

export interface AdminShellViewProps {
  children: ReactNode;
}

/**
 * Wraps every `web-admin` Page's `AppShell` and renders the email-verification
 * banner (US-F1.3) when `user.emailVerifiedAt` is null. This is the "read auth
 * state at the Page/View layer, not inside a pure component" seam called for by
 * the pure-component invariant — `AppShell` itself (packages/ui) stays context-free.
 */
export function AdminShellView({ children }: AdminShellViewProps) {
  const { isAuthenticated, isEmailVerified, resendVerificationEmail } = useAuth();
  const [isSending, setIsSending] = useState(false);
  const [justSent, setJustSent] = useState(false);

  const handleResend = useCallback(async () => {
    setIsSending(true);
    try {
      await resendVerificationEmail();
      setJustSent(true);
    } finally {
      setIsSending(false);
    }
  }, [resendVerificationEmail]);

  return (
    <AppShell>
      {isAuthenticated && !isEmailVerified ? (
        <VerificationBanner isSending={isSending} justSent={justSent} onResend={handleResend} />
      ) : null}
      {children}
    </AppShell>
  );
}
