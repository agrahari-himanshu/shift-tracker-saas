import { useState } from 'react';
import { Controller } from 'react-hook-form';
import { Typography } from '@mui/material';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { useAuth } from '../../hooks/useAuth';
import { Root } from './ResetPasswordView.styles';
import { resetPasswordSchema, ResetPasswordFormValues } from './resetPasswordSchema';

export interface ResetPasswordViewProps {
  /** Raw token, already extracted from `?token=` by the Page (route-param resolution is a Page concern, §5). */
  token: string;
  onSuccess: () => void;
}

/** US-F1.4 — set a new password from the emailed link. */
export function ResetPasswordView({ token, onSuccess }: ResetPasswordViewProps) {
  const { resetPassword, isLoading } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useFormValidationState<ResetPasswordFormValues>(resetPasswordSchema, {
    defaultValues: { newPassword: '' },
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await resetPassword({ token, newPassword: values.newPassword });
      onSuccess();
    } catch {
      setSubmitError('This reset link has expired or already used — request a new one.');
    }
  });

  return (
    <Root>
      <Typography variant="h5">Set a new password</Typography>
      <Controller
        name="newPassword"
        control={control}
        render={({ field }) => (
          <TextField
            label="New password"
            type="password"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.newPassword?.message}
            autoComplete="new-password"
          />
        )}
      />
      {submitError ? (
        <Typography variant="body2" color="error">
          {submitError}
        </Typography>
      ) : null}
      <Button variant="contained" isLoading={isLoading} onClick={submit}>
        Reset password
      </Button>
    </Root>
  );
}
