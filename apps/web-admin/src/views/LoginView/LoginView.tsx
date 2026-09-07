import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './LoginView.styles';
import { loginSchema, LoginFormValues } from './loginSchema';

export interface LoginViewProps {
  onSuccess: () => void;
}

/** US-F1.2 — login form → on success redirect to dashboard; on failure, inline
 * error with no account-enumeration wording (matches TDD §6's 401 contract). */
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
