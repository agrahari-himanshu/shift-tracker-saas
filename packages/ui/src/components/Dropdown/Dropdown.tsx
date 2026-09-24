import { memo } from 'react';
import { FormHelperText, InputLabel, MenuItem, Select, SelectChangeEvent } from '@mui/material';
import { StyledFormControl } from './Dropdown.styles';

export interface DropdownOption {
  value: string;
  label: string;
}

export interface DropdownProps {
  label: string;
  value: string | string[];
  options: DropdownOption[];
  onChange: (value: string | string[]) => void;
  multiple?: boolean;
  error?: string;
  disabled?: boolean;
  name?: string;
}

/**
 * `FormField` family member (frontend TDD §3.1) — wraps MUI `Select` once so
 * every select/multiselect in every app gets the same label/error layout as
 * `TextField`. Pure: value/onChange/error are props, no react-hook-form
 * awareness here (that lives one layer up, via `Controller`).
 */
export const Dropdown = memo(function Dropdown({
  label,
  value,
  options,
  onChange,
  multiple = false,
  error,
  disabled = false,
  name,
}: DropdownProps) {
  const labelId = `dropdown-label-${name ?? label}`;

  const handleChange = (event: SelectChangeEvent<string | string[]>) => {
    onChange(event.target.value as string | string[]);
  };

  return (
    <StyledFormControl error={Boolean(error)} disabled={disabled} size="small">
      <InputLabel id={labelId} size="small">
        {label}
      </InputLabel>
      <Select
        labelId={labelId}
        label={label}
        name={name}
        multiple={multiple}
        value={value}
        size="small"
        onChange={handleChange}
        renderValue={(selected) => {
          const selectedValues = Array.isArray(selected) ? selected : [selected];
          return options
            .filter((option) => selectedValues.includes(option.value))
            .map((option) => option.label)
            .join(', ');
        }}
      >
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
      {error ? <FormHelperText>{error}</FormHelperText> : null}
    </StyledFormControl>
  );
});
