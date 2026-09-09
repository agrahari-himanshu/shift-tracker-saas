import { ChangeEvent, memo } from 'react';
import { StyledTextField } from './TimePicker.styles';

export interface TimePickerProps {
  label: string;
  /** `HH:mm`, 24-hour. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  name?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1/§3.2 — backs manual
 * `Shift.startTime`/`endTime` entry). Wraps a native `<input type="time">`;
 * no `@mui/x-date-pickers` dependency.
 */
export const TimePicker = memo(function TimePicker({
  label,
  value,
  onChange,
  error,
  disabled = false,
  name,
}: TimePickerProps) {
  return (
    <StyledTextField
      type="time"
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
