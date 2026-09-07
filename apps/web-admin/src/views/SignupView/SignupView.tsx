import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Typography } from '@mui/material';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './SignupView.styles';
import { signupSchema, SignupFormValues } from './signupSchema';

export interface SignupViewProps {
  onSuccess: () => void;
}

/**
 * US-F1.1 — signup form (email/password/companyName, zod against
 * `SignupRequestDto`'s shape) → on success, `AuthContext` is populated (via
 * `useAuth`) and the caller (Page) redirects to the dashboard.
 */
export function SignupView({ onSuccess }: SignupViewProps) {
  const { signup, isLoading } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useFormValidationState<SignupFormValues>(signupSchema, {
    defaultValues: { email: '', password: '', companyName: '' },
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await signup(values);
      onSuccess();
    } catch {
      setSubmitError('Something went wrong — that email may already be in use.');
    }
  });

  return (
    <Root>
      <Typography variant="h5">Create your company</Typography>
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
            autoComplete="new-password"
          />
        )}
      />
      <Controller
        name="companyName"
        control={control}
        render={({ field }) => (
          <TextField
            label="Company name"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.companyName?.message}
          />
        )}
      />
      {submitError ? (
        <Typography variant="body2" color="error">
          {submitError}
        </Typography>
      ) : null}
      <Button variant="contained" isLoading={isLoading} onClick={submit}>
        Sign up
      </Button>
    </Root>
  );
}
