import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields, HelperNote } from './StaffForm.styles';
import { staffFormSchema, StaffFormValues } from './staffFormSchema';

export interface StaffFormProps {
  /** Prefilled values for edit mode; omitted (blank form) for create. */
  initialValues?: Partial<StaffFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: StaffFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no fetching. `onSubmit` is a
 * callback prop; this form never calls `staffService` directly. PIN stays
 * plaintext here and is submitted plaintext — the backend hashes it
 * (bcrypt cost-8); this component never transforms it.
 */
export const StaffForm = memo(function StaffForm({
  initialValues,
  isSubmitting,
  onSubmit,
  onCancel,
}: StaffFormProps) {
  const { control, handleSubmit, formState } = useFormValidationState<StaffFormValues>(staffFormSchema, {
    defaultValues: { name: '', pin: '', weeklyHourCap: undefined, ...initialValues },
  });

  const submit = handleSubmit((values) => {
    onSubmit(values);
  });

  return (
    <Fields>
      <Controller
        name="name"
        control={control}
        render={({ field }) => (
          <TextField
            label="Name"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.name?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="pin"
        control={control}
        render={({ field }) => (
          <TextField
            label="PIN"
            type="text"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.pin?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <HelperNote variant="caption">
        PIN is sent plaintext to backend and hashed there.
      </HelperNote>
      <Controller
        name="weeklyHourCap"
        control={control}
        render={({ field }) => (
          <TextField
            label="Weekly hour cap"
            value={field.value != null ? String(field.value) : ''}
            onChange={field.onChange}
            error={formState.errors.weeklyHourCap?.message}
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
  );
});
