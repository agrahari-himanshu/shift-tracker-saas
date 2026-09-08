import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Button, TextField, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields } from './RestaurantForm.styles';
import { restaurantFormSchema, RestaurantFormValues } from './restaurantFormSchema';

export interface RestaurantFormProps {
  /** Prefilled values for edit mode; omitted (blank form) for create. */
  initialValues?: Partial<RestaurantFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: RestaurantFormValues) => void;
  onCancel: () => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no fetching. `onSubmit` is a
 * callback prop; this form never calls `restaurantService` directly.
 */
export const RestaurantForm = memo(function RestaurantForm({
  initialValues,
  isSubmitting,
  onSubmit,
  onCancel,
}: RestaurantFormProps) {
  const { control, handleSubmit, formState } = useFormValidationState<RestaurantFormValues>(restaurantFormSchema, {
    defaultValues: { name: '', address: '', timezone: '', ...initialValues },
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
        name="address"
        control={control}
        render={({ field }) => (
          <TextField
            label="Address"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.address?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="timezone"
        control={control}
        render={({ field }) => (
          <TextField
            label="Timezone"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.timezone?.message}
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
