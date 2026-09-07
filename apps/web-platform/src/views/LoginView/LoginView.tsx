import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Typography } from '@mui/material';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './LoginView.styles';
import { loginSchema, LoginFormValues } from './loginSchema';

export interface LoginViewProps {
  onSuccess: () => void;
}

/**
 * US-F2.1 — Platform Admin login. Posts to the same `/auth/login` as
 * `web-admin`'s `LoginView`; whether the resulting JWT belongs to a platform
 * admin is a route-guard concern (`useRequirePlatformAdmin`), not this form's.
 */
export function LoginView({ onSuccess }: LoginViewProps) {
  const { login, isLoading } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useFormValidationState<LoginFormValues>(loginSchema, {
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await login(values);
      onSuccess();
    } catch {
      setSubmitError('Incorrect email or password.');
    }
  });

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
