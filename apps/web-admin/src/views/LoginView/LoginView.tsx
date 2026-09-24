import { useCallback, useState } from 'react';
import { Controller } from 'react-hook-form';
import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { Button, MfaCodeField, MfaCodeMode, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './LoginView.styles';
import { loginSchema, LoginFormValues } from './loginSchema';
import { mfaChallengeSchema, MfaChallengeFormValues } from './mfaChallengeSchema';

export interface LoginViewProps {
  onSuccess: () => void;
}

/**
 * US-F1.2 — login form → on success redirect to dashboard; on failure, inline
 * error with no account-enumeration wording (matches TDD §6's 401 contract).
 *
 * TDD §6.8 — a second local UI step (local to this View, per frontend TDD §5,
 * not domain state) renders when `POST /auth/login` comes back with
 * `mfaRequired: true`: a code-entry field submitting to
 * `useAuth().challengeMfa`, which reuses the exact same session-population
 * path as an ordinary login (`applySession` inside the hook) — nothing here
 * duplicates that logic.
 */
export function LoginView({ onSuccess }: LoginViewProps) {
  const { login, challengeMfa, cancelMfaChallenge, isMfaChallengeInProgress, isLoading } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [mfaCodeMode, setMfaCodeMode] = useState<MfaCodeMode>('totp');

  const { control, handleSubmit, formState } = useFormValidationState<LoginFormValues>(loginSchema, {
    defaultValues: { email: '', password: '' },
  });

  const {
    control: mfaControl,
    handleSubmit: handleMfaSubmit,
    formState: mfaFormState,
  } = useFormValidationState<MfaChallengeFormValues>(mfaChallengeSchema, {
    defaultValues: { code: '' },
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await login(values);
    } catch {
      setSubmitError('Incorrect email or password.');
      return;
    }
    // `isMfaChallengeInProgress` flips true synchronously (via AuthContext)
    // when `login` detects `mfaRequired`; only proceed to `onSuccess` for an
    // ordinary, already-complete login.
    if (!isMfaChallengeInProgress) {
      onSuccess();
    }
  });

  const submitMfaChallenge = handleMfaSubmit(async (values) => {
    setSubmitError(null);
    try {
      await challengeMfa(values.code);
      onSuccess();
    } catch {
      setSubmitError('Incorrect code. Please try again.');
    }
  });

  const handleBackToCredentials = useCallback(() => {
    setSubmitError(null);
    cancelMfaChallenge();
  }, [cancelMfaChallenge]);

  if (isMfaChallengeInProgress) {
    return (
      <Root>
        <Typography variant="h5">Two-factor verification</Typography>
        <Typography variant="body2" color="text.secondary">
          Enter the code from your authenticator app.
        </Typography>
        <Controller
          name="code"
          control={mfaControl}
          render={({ field }) => (
            <MfaCodeField
              mode={mfaCodeMode}
              value={field.value}
              onChange={field.onChange}
              onToggleMode={() => setMfaCodeMode((m) => (m === 'totp' ? 'recovery' : 'totp'))}
              error={mfaFormState.errors.code?.message}
              disabled={isLoading}
            />
          )}
        />
        {submitError ? (
          <Typography variant="body2" color="error">
            {submitError}
          </Typography>
        ) : null}
        <Button variant="contained" isLoading={isLoading} onClick={submitMfaChallenge}>
          Verify
        </Button>
        <Link component="button" type="button" variant="body2" onClick={handleBackToCredentials}>
          Back to login
        </Link>
      </Root>
    );
  }

  return (
    <Root>
      <Typography variant="h5">Log in</Typography>
      <Controller
        name="email"
        control={control}
        render={({ field }) => (
          <TextField
            label="Email"
            type="email"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.email?.message}
            autoComplete="email"
          />
        )}
      />
      <Controller
        name="password"
        control={control}
        render={({ field }) => (
          <TextField
            label="Password"
            type="password"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.password?.message}
            autoComplete="current-password"
          />
        )}
      />
      {submitError ? (
        <Typography variant="body2" color="error">
          {submitError}
        </Typography>
      ) : null}
      <Button variant="contained" isLoading={isLoading} onClick={submit}>
        Log in
      </Button>
      <Link component={RouterLink} to="/forgot-password" variant="body2">
        Forgot your password?
      </Link>
    </Root>
  );
}
