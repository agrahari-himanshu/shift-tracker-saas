import { useCallback, useState } from 'react';
import { Controller } from 'react-hook-form';
import { Link, Typography } from '@mui/material';
import { Button, MfaCodeField, MfaCodeMode, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './LoginView.styles';
import { loginSchema, LoginFormValues } from './loginSchema';
import { mfaChallengeSchema, MfaChallengeFormValues } from './mfaChallengeSchema';

export interface LoginViewProps {
  onSuccess: () => void;
}

/**
 * US-F2.1 — Platform Admin login. Posts to the same `/auth/login` as
 * `web-admin`'s `LoginView`; whether the resulting JWT belongs to a platform
 * admin is a route-guard concern (`useRequirePlatformAdmin`), not this form's.
 *
 * TDD §6.8 — mirrors `web-admin`'s two-step MFA challenge UX: a local UI step
 * (not domain state) renders when `login` reports `isMfaChallengeInProgress`,
 * submitting to `useAuth().challengeMfa`, which reuses the same session
 * population path as an ordinary login.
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
      <Typography variant="h5">Platform Admin login</Typography>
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
    </Root>
  );
}
