import { memo, useEffect } from 'react';
import { useCountdown } from '@shift-tracker/ui';
import { CodeText, CountdownText, Root } from './EnrollmentCodeDisplay.styles';

export interface EnrollmentCodeDisplayProps {
  code: string;
  /** ISO expiry timestamp, e.g. `EnrollmentCodeResponse.expiresAt` (10-min TTL). */
  expiresAt: string;
  /** Fired once the live countdown reaches zero — caller decides what happens next. */
  onExpire: () => void;
}

/**
 * Pure — shows the enrollment code in large digits plus a live `m:ss` countdown
 * to expiry, using `packages/ui`'s `useCountdown` pure hook. Ticking is the only
 * "side effect" here, and it's bounded to calling the `onExpire` callback prop
 * once, per frontend TDD §3's pure-component contract.
 */
export const EnrollmentCodeDisplay = memo(function EnrollmentCodeDisplay({
  code,
  expiresAt,
  onExpire,
}: EnrollmentCodeDisplayProps) {
  const { formatted, isExpired } = useCountdown(expiresAt);

  useEffect(() => {
    if (isExpired) {
      onExpire();
    }
  }, [isExpired, onExpire]);

  return (
    <Root>
      <CodeText variant="h1">{code}</CodeText>
      <CountdownText variant="body2" $isExpired={isExpired}>
        {isExpired ? 'Code expired' : formatted}
      </CountdownText>
    </Root>
  );
});
