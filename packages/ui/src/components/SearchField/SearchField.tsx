import { ChangeEvent, memo } from 'react';
import InputAdornment from '@mui/material/InputAdornment';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import { IconButton } from '../IconButton';
import { StyledSearchField } from './SearchField.styles';

export interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * `FormField` family member (frontend TDD §3.1), sibling to `TextField` —
 * same pure value/onChange contract, but with a leading search icon and a
 * trailing clear action that only appears once there's something to clear.
 * Built as its own component rather than widening `TextField` with
 * adornment props, since those are search-specific affordances, not a
 * general form-field concern.
 *
 * Backs `DataTableFilterBar`'s `kind: 'search'` filters (frontend TDD §7.2).
 */
export const SearchField = memo(function SearchField({
  label,
  value,
  onChange,
  placeholder,
  disabled = false,
}: SearchFieldProps) {
  return (
    <StyledSearchField
      label={label}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      fullWidth
      size="small"
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
          endAdornment:
            value !== '' ? (
              <InputAdornment position="end">
                <IconButton
                  aria-label={`Clear ${label}`}
                  size="small"
                  onClick={() => onChange('')}
                  disabled={disabled}
                >
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
        },
      }}
    />
  );
});
