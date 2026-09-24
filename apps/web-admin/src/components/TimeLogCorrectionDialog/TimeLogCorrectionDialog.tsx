import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Dialog, DialogContent, DialogTitle } from '@mui/material';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields, HelperNote } from './TimeLogCorrectionDialog.styles';
import { timeLogCorrectionFormSchema, TimeLogCorrectionFormValues } from './timeLogCorrectionFormSchema';

export interface TimeLogCorrectionDialogProps {
  open: boolean;
  initialValues?: Partial<TimeLogCorrectionFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: TimeLogCorrectionFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3) — the manual `TimeLog` correction form.
 * `onSubmit` is a callback prop; this never calls `timeLogService` directly,
 * that round trip lives in `useTimeTracking`'s existing `correctTimeLog`,
 * called one layer up in `TimeLogsEditorView`.
 *
 * All four time fields carry the original as-recorded value forward as a
 * placeholder only — submitting is never a silent overwrite: `reason` is
 * required, and the backend's `AuditLogInterceptor` captures the pre-
 * correction row regardless of which fields this form actually changed.
 */
export const TimeLogCorrectionDialog = memo(function TimeLogCorrectionDialog({
  open,
  initialValues,
  isSubmitting,
  onSubmit,
  onCancel,
}: TimeLogCorrectionDialogProps) {
  const { control, handleSubmit, formState } = useFormValidationState<TimeLogCorrectionFormValues>(
    timeLogCorrectionFormSchema,
    {
      values: {
        clockInAt: '',
        clockOutAt: '',
        reason: '',
        ...initialValues,
      },
    },
  );

  if (!open) return null;

  const submit = handleSubmit((values) => onSubmit(values));

  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>Correct time log</DialogTitle>
      <DialogContent>
        <Fields>
          <HelperNote variant="caption">
            Leave a field blank to keep its current value. Times are ISO-8601 instants (e.g.
            2026-09-14T17:00:00.000Z).
          </HelperNote>
          <Controller
            name="clockInAt"
            control={control}
            render={({ field }) => (
              <TextField
                label="Clock in"
                value={field.value ?? ''}
                onChange={field.onChange}
                error={formState.errors.clockInAt?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="clockOutAt"
            control={control}
            render={({ field }) => (
              <TextField
                label="Clock out"
                value={field.value ?? ''}
                onChange={field.onChange}
                error={formState.errors.clockOutAt?.message}
                disabled={isSubmitting}
              />
            )}
          />
          {/* TODO(frontend-engineer): break correction (breakStartAt/breakEndAt) removed here —
              CorrectTimeLogRequestDto is now clockInAt/clockOutAt-only pending a product-owner
              decision on a multi-break correction API shape (see the DTO's doc comment,
              multiple-breaks-per-shift task, 2026-09-24). */}
          <Controller
            name="reason"
            control={control}
            render={({ field }) => (
              <TextField
                label="Reason"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.reason?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Actions>
            <Button variant="text" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
              Save correction
            </Button>
          </Actions>
        </Fields>
      </DialogContent>
    </Dialog>
  );
});
