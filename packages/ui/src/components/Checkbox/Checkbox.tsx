import { memo, ReactNode, useEffect, useRef } from 'react';
import MuiCheckbox from '@mui/material/Checkbox';
import { StyledFormControlLabel } from './Checkbox.styles';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  indeterminate?: boolean;
}

export const Checkbox = memo(function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
  indeterminate = false,
}: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <StyledFormControlLabel
      control={
        <MuiCheckbox
          inputRef={inputRef}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          indeterminate={indeterminate}
        />
      }
      label={label}
    />
  );
});
