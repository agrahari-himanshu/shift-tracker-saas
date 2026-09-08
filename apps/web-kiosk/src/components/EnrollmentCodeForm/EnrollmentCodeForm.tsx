import { memo, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, TextField } from '@shift-tracker/ui';
import { ErrorText, Root } from './EnrollmentCodeForm.styles';

export interface EnrollmentCodeFormProps {
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
}

/**
 * Pure — the kiosk's enrollment entry point. Local `useState` here is UI-only
 * (the in-progress text of the code field), the same shape as `InviteFormDialog`
 * owning its own form-input state; no context, no fetching, no direct
 * `packages/api-client` call — submission is a callback prop.
 */
export const EnrollmentCodeForm = memo(function EnrollmentCodeForm({
  isSubmitting,
  error,
  onSubmit,
}: EnrollmentCodeFormProps) {
  const [code, setCode] = useState('');

  const handleSubmit = () => {
    if (!code.trim()) return;
    onSubmit(code.trim());
  };

  return (
    <Root>
      <Typography variant="h5">Enter enrollment code</Typography>
      <TextField label="Enrollment code" value={code} onChange={setCode} disabled={isSubmitting} />
      {error ? <ErrorText variant="body2">{error}</ErrorText> : null}
      <Button variant="contained" isLoading={isSubmitting} onClick={handleSubmit}>
        Connect
      </Button>
    </Root>
  );
});
