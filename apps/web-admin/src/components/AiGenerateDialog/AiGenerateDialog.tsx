import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Dialog, DialogContent, DialogTitle, Typography } from '@mui/material';
import { Button, DatePickerInput, Dropdown, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields } from './AiGenerateDialog.styles';
import { aiGenerateFormSchema, AiGenerateFormValues } from './aiGenerateFormSchema';

export interface AiGenerateDialogProps {
  open: boolean;
  staffList: { id: string; name: string }[];
  isSubmitting: boolean;
  onSubmit: (values: AiGenerateFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3.2) — staff-multiselect + week-start date
 * for `POST .../ai-generate`. Never calls `schedulesAiService` directly.
 */
export const AiGenerateDialog = memo(function AiGenerateDialog({
  open,
  staffList,
  isSubmitting,
  onSubmit,
  onCancel,
}: AiGenerateDialogProps) {
  const { control, handleSubmit, formState } = useFormValidationState<AiGenerateFormValues>(aiGenerateFormSchema, {
    defaultValues: { weekStartDate: '', staffIds: [] },
  });

  if (!open) return null;

  const submit = handleSubmit((values) => onSubmit(values));

  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>Generate schedule with AI</DialogTitle>
      <DialogContent>
        <Fields>
          <Typography variant="body2">
            Generates a draft batch of shifts for review — nothing is published until you approve it.
          </Typography>
          <Controller
            name="weekStartDate"
            control={control}
            render={({ field }) => (
              <DatePickerInput
                label="Week start (Monday)"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.weekStartDate?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="staffIds"
            control={control}
            render={({ field }) => (
              <Dropdown
                label="Staff to schedule"
                multiple
                value={field.value}
                onChange={(value) => field.onChange(value)}
                options={staffList.map((staff) => ({ value: staff.id, label: staff.name }))}
                error={formState.errors.staffIds?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Actions>
            <Button variant="text" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
              Generate
            </Button>
          </Actions>
        </Fields>
      </DialogContent>
    </Dialog>
  );
});
