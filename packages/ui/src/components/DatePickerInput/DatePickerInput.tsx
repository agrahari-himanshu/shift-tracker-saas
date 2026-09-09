import { ChangeEvent, memo } from 'react';
import { StyledTextField } from './DatePickerInput.styles';

export interface DatePickerInputProps {
  label: string;
  /** ISO date string, `YYYY-MM-DD`. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  name?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1). Wraps a native
 * `<input type="date">` via MUI `TextField` — no `@mui/x-date-pickers`
 * dependency; the native control already returns/accepts `YYYY-MM-DD`.
 */
export const DatePickerInput = memo(function DatePickerInput({
  label,
  value,
  onChange,
  error,
  disabled = false,
  name,
}: DatePickerInputProps) {
  return (
    <StyledTextField
      type="date"
      label={label}
      name={name}
      value={value}
      disabled={disabled}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      InputLabelProps={{ shrink: true }}
      fullWidth
    />
  );
});
