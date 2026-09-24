import { ChangeEvent, memo } from 'react';
import { StyledTextField } from './TextField.styles';

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: 'text' | 'password' | 'email';
  name?: string;
  disabled?: boolean;
  autoComplete?: string;
  placeholder?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1) — wraps MUI's `TextField` once so
 * every form in every app gets the same label/error/helper-text layout for free.
 * Pure: value/onChange/error come in as props, no `react-hook-form` awareness here
 * (that lives in the `Controller` usage one layer up, in the View).
 */
export const TextField = memo(function TextField({
  label,
  value,
  onChange,
  error,
  type = 'text',
  name,
  disabled = false,
  autoComplete,
  placeholder,
}: TextFieldProps) {
  return (
    <StyledTextField
      label={label}
      name={name}
      type={type}
      value={value}
      disabled={disabled}
      autoComplete={autoComplete}
      placeholder={placeholder}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      fullWidth
      size="small"
    />
  );
});
