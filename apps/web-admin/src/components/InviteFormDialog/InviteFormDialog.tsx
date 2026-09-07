import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Dialog, DialogTitle } from '@mui/material';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import type { InviteRequestDto } from '@shift-tracker/types';
import { Actions, Content, Fields } from './InviteFormDialog.styles';
import { inviteFormSchema, InviteFormValues } from './inviteFormSchema';

export interface InviteFormDialogProps {
  open: boolean;
  isSubmitting: boolean;
  onSubmit: (body: InviteRequestDto) => void;
  onClose: () => void;
}

/**
 * Narrowed for this phase (plan §1, US-F1.5): email only — no role selector, no
 * restaurant picker. Role is implicitly 'OWNER'. The full version with
 * role/restaurant fields (frontend TDD §12) ships in the Phase 2 plan once
 * `Restaurant` exists. Pure: no context, no fetching — `onSubmit` is a callback.
 */
export const InviteFormDialog = memo(function InviteFormDialog({
  open,
  isSubmitting,
  onSubmit,
  onClose,
}: InviteFormDialogProps) {
  const { control, handleSubmit, formState, reset } = useFormValidationState<InviteFormValues>(inviteFormSchema, {
    defaultValues: { invitedEmail: '' },
  });

  const submit = handleSubmit((values) => {
    onSubmit({ invitedEmail: values.invitedEmail, role: 'OWNER' });
    reset();
  });

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>Invite a co-owner</DialogTitle>
      <Content>
        <Fields>
          <Controller
            name="invitedEmail"
            control={control}
            render={({ field }) => (
              <TextField
                label="Email"
                type="email"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.invitedEmail?.message}
                disabled={isSubmitting}
              />
            )}
          />
        </Fields>
      </Content>
      <Actions>
        <Button variant="text" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
          Send invite
        </Button>
      </Actions>
    </Dialog>
  );
});
