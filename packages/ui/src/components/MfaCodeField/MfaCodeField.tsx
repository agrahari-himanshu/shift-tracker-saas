import { memo } from 'react';
import { TextField } from '../TextField';
import { Link } from '../Link';
import { Root } from './MfaCodeField.styles';

export type MfaCodeMode = 'totp' | 'recovery';

export interface MfaCodeFieldProps {
  mode: MfaCodeMode;
  value: string;
  onChange: (value: string) => void;
  onToggleMode: () => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Pure (frontend TDD §3) — a single code-entry field shared by the login
 * MFA-challenge step and the settings enroll/disable flows. `mode` only
 * changes label/placeholder/autoComplete; the caller's zod schema (§9) owns
 * the actual length/charset validation difference (6-digit TOTP vs. the
 * backend's 6–20 char recovery code) and passes the result in as `error`.
 */
export const MfaCodeField = memo(function MfaCodeField({
  mode,
  value,
  onChange,
  onToggleMode,
  error,
  disabled = false,
}: MfaCodeFieldProps) {
  return (
    <Root>
      <TextField
        label={mode === 'totp' ? 'Authenticator code' : 'Recovery code'}
        value={value}
        onChange={onChange}
        error={error}
        disabled={disabled}
        autoComplete="one-time-code"
      />
      <Link component="button" type="button" variant="body2" onClick={onToggleMode}>
        {mode === 'totp' ? 'Use a recovery code instead' : 'Use an authenticator code instead'}
      </Link>
    </Root>
  );
});
