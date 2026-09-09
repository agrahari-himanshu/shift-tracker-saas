import { memo } from 'react';
import { Controller } from 'react-hook-form';
import { Button, Dropdown, TextField, useFormValidationState } from '@shift-tracker/ui';
import { Actions, Fields } from './PayrollPolicyForm.styles';
import { payrollPolicyFormSchema, PayrollPolicyFormValues } from './payrollPolicyFormSchema';

export interface PayrollPolicyFormProps {
  initialValues?: Partial<PayrollPolicyFormValues>;
  isSubmitting: boolean;
  onSubmit: (values: PayrollPolicyFormValues) => void;
}

const ROUNDING_DIRECTION_OPTIONS = [
  { value: 'UP', label: 'Up' },
  { value: 'DOWN', label: 'Down' },
  { value: 'NEAREST', label: 'Nearest' },
];

/**
 * Pure component (frontend TDD §3.2) — rounding/grace/auto-deduct fields.
 * The company/restaurant scope toggle is owned by the caller (View); this
 * component only ever edits the fields of one already-selected scope.
 */
export const PayrollPolicyForm = memo(function PayrollPolicyForm({
  initialValues,
  isSubmitting,
  onSubmit,
}: PayrollPolicyFormProps) {
  const { control, handleSubmit, formState } = useFormValidationState<PayrollPolicyFormValues>(
    payrollPolicyFormSchema,
    {
      values: {
        roundingIncrementMinutes: 0,
        roundingDirection: 'NEAREST',
        gracePeriodMinutes: 0,
        autoDeductBreakMinutes: 0,
        autoDeductBreakThresholdMinutes: null,
        ...initialValues,
      },
    },
  );

  const submit = handleSubmit((values) => onSubmit(values));

  return (
    <Fields>
      <Controller
        name="roundingIncrementMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Rounding increment (minutes)"
            value={String(field.value)}
            onChange={field.onChange}
            error={formState.errors.roundingIncrementMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="roundingDirection"
        control={control}
        render={({ field }) => (
          <Dropdown
            label="Rounding direction"
            value={field.value}
            onChange={(value) => field.onChange(value)}
            options={ROUNDING_DIRECTION_OPTIONS}
            error={formState.errors.roundingDirection?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="gracePeriodMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Grace period (minutes)"
            value={String(field.value)}
            onChange={field.onChange}
            error={formState.errors.gracePeriodMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="autoDeductBreakMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Auto-deduct break (minutes)"
            value={String(field.value)}
            onChange={field.onChange}
            error={formState.errors.autoDeductBreakMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Controller
        name="autoDeductBreakThresholdMinutes"
        control={control}
        render={({ field }) => (
          <TextField
            label="Auto-deduct threshold (minutes, blank = never)"
            value={field.value != null ? String(field.value) : ''}
            onChange={(value) => field.onChange(value === '' ? null : value)}
            error={formState.errors.autoDeductBreakThresholdMinutes?.message}
            disabled={isSubmitting}
          />
        )}
      />
      <Actions>
        <Button variant="contained" isLoading={isSubmitting} onClick={submit}>
          Save policy
        </Button>
      </Actions>
    </Fields>
  );
});
