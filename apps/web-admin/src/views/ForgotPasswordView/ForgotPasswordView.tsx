import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Typography } from '@mui/material';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './ForgotPasswordView.styles';
import { forgotPasswordSchema, ForgotPasswordFormValues } from './forgotPasswordSchema';

/** US-F1.4 — request a reset link. Backend always returns 200 (TDD §2.1's
 * no-account-enumeration rule) so this view shows one confirmation message
 * regardless of the outcome. */
export function ForgotPasswordView() {
  const { forgotPassword, isLoading } = useAuth();
  const [submitted, setSubmitted] = useState(false);

  const { control, handleSubmit, formState } = useFormValidationState<ForgotPasswordFormValues>(forgotPasswordSchema, {
    defaultValues: { email: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await forgotPassword(values);
    } finally {
      setSubmitted(true);
    }
  });

  if (submitted) {
    return (
      <Root>
        <Typography variant="body1">If that email exists, we&apos;ve sent a reset link.</Typography>
      </Root>
    );
  }

  return (
    <Root>
      <Typography variant="h5">Forgot your password?</Typography>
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
      <Button variant="contained" isLoading={isLoading} onClick={submit}>
        Send reset link
      </Button>
    </Root>
  );
}
