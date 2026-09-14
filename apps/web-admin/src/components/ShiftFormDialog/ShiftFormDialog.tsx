import { memo } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { Dialog, DialogContent, DialogTitle } from '@mui/material';
import { Button, DatePickerInput, Dropdown, TimePicker, useFormValidationState } from '@shift-tracker/ui';
import { HourCapAdvisory, Actions, Fields } from './ShiftFormDialog.styles';
import { shiftFormSchema, ShiftFormValues } from './shiftFormSchema';

export interface ShiftFormDialogProps {
  open: boolean;
  staffList: { id: string; name: string; weeklyHourCap?: number | null }[];
  initialValues?: Partial<ShiftFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: ShiftFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3.2) — create/edit a single manual shift.
 * `onSubmit` is a callback prop; never calls `shiftService` directly.
 */
export const ShiftFormDialog = memo(function ShiftFormDialog({
  open,
  staffList,
  initialValues,
  isSubmitting,
  onSubmit,
  onCancel,
}: ShiftFormDialogProps) {
  const { control, handleSubmit, formState } = useFormValidationState<ShiftFormValues>(shiftFormSchema, {
    values: { staffId: '', date: '', startTime: '', endTime: '', ...initialValues },
  });
  const selectedStaffId = useWatch({ control, name: 'staffId' });

  if (!open) return null;

  const submit = handleSubmit((values) => onSubmit(values));

  // Advisory only (TDD §8.5) — `Staff.weeklyHourCap` is a visibility signal to a manager when
  // scheduling, never a hard block on what can actually be scheduled/paid.
  const selectedStaff = staffList.find((staff) => staff.id === selectedStaffId);
  const weeklyHourCap = selectedStaff?.weeklyHourCap;

  return (
    <Dialog open={open} onClose={onCancel}>
      <DialogTitle>{initialValues ? 'Edit shift' : 'Add shift'}</DialogTitle>
      <DialogContent>
        <Fields>
          <Controller
            name="staffId"
            control={control}
            render={({ field }) => (
              <Dropdown
                label="Staff member"
                value={field.value}
                onChange={(value) => field.onChange(value)}
                options={staffList.map((staff) => ({ value: staff.id, label: staff.name }))}
                error={formState.errors.staffId?.message}
                disabled={isSubmitting}
              />
            )}
          />
          {weeklyHourCap != null ? (
            <HourCapAdvisory variant="caption">
              {selectedStaff?.name} has a {weeklyHourCap}-hour weekly cap. Scheduling beyond it is still allowed —
              this is a visibility signal only.
            </HourCapAdvisory>
          ) : null}
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DatePickerInput
                label="Date"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.date?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="startTime"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="Start time"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.startTime?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Controller
            name="endTime"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="End time"
                value={field.value}
                onChange={field.onChange}
                error={formState.errors.endTime?.message}
                disabled={isSubmitting}
              />
            )}
          />
          <Actions>
            <Button variant="text" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
              Save
            </Button>
          </Actions>
        </Fields>
      </DialogContent>
    </Dialog>
  );
});
