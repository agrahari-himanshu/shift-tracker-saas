import { memo, useId } from 'react';
import { FormHelperText, MenuItem, Select, SelectChangeEvent } from '@mui/material';
import { StyledFormControl, StyledInputLabel } from './Dropdown.styles';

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
  // Generated via `useId` rather than `name ?? label` — the previous fallback broke
  // `aria-labelledby` whenever `label` contained spaces and no `name` was passed (as with
  // every field in `PayrollPolicyForm`), since that attribute is parsed as a space-separated
  // id list and a multi-word label id never resolves to itself.
  const generatedId = useId();
  const labelId = `dropdown-label-${generatedId}`;
  // MUI's `Select` only assigns its combobox display an `id` (`buttonId` in `SelectInput.js`)
  // from `SelectDisplayProps.id || (name && \`mui-component-select-${name}\`)` — with no `name`
  // passed (every field in `PayrollPolicyForm`), the combobox and its hidden native input end up
  // with neither an `id` nor a `name`, which is what the "form field element should have an id
  // or name attribute" check flags. Passing `id` explicitly covers that regardless of `name`.
  const selectId = `dropdown-select-${generatedId}`;
  // The combobox `id` above only labels the *visible* display div. Chrome's native "no label
  // associated with a form field" check looks for `<label for>`/wrapping, which only recognizes
  // actual labelable elements (input/select/textarea/...) — the display div doesn't qualify.
  // `Select`'s hidden native `<input>` does, but it has no way to receive an `id` except via
  // `inputProps`, so we give it one here and point the label's `htmlFor` at it below.
  const nativeInputId = `dropdown-select-input-${generatedId}`;
  // Unlike `TextField`, `Select` always renders its selected value inside the
  // box (via `renderValue` below) even before the label has floated — so if
  // `InputLabel`'s shrink state ever lags one render behind the actual
  // `value` prop (e.g. `value` arriving from a `react-hook-form` `Controller`
  // that starts `undefined` before async `initialValues` resolve), the
  // unshrunk label visually collides with that value text. `TextField` never
  // shows this because it has nothing rendered to collide with while empty.
  // Driving `shrink` explicitly off `value` — rather than leaving it to
  // `MuiFormControl`'s own filled-tracking — removes that race entirely.
  const hasValue = Array.isArray(value) ? value.length > 0 : value !== '';

  const handleChange = (event: SelectChangeEvent<string | string[]>) => {
    onChange(event.target.value as string | string[]);
  };

  return (
    // `variant="outlined"` is passed to both `FormControl` and `InputLabel` explicitly.
    // `InputLabel` normally infers it from `FormControl` context, but relying on that context
    // here left the label using the "standard" variant's translate/scale math (detached to the
    // left, not resting in the notch) while the border's notch used the outlined one — the same
    // distrust-implicit-context reasoning as driving `shrink`/`notched` off `value` above.
    <StyledFormControl error={Boolean(error)} disabled={disabled} size="small" variant="outlined">
      <StyledInputLabel
        id={labelId}
        htmlFor={nativeInputId}
        size="small"
        variant="outlined"
        shrink={hasValue || undefined}
      >
        {label}
      </StyledInputLabel>
      <Select
        id={selectId}
        labelId={labelId}
        label={label}
        inputProps={{ id: nativeInputId }}
        // Falls back to `selectId` when no `name` is passed — `Select` forwards `name` verbatim
        // to its hidden native `<input>`, which otherwise renders with no `name`, tripping the
        // same "form field should have an id or name" check as the combobox display above.
        name={name ?? selectId}
        multiple={multiple}
        value={value}
        size="small"
        notched={hasValue || undefined}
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
