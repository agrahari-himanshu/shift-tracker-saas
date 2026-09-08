import { memo, ReactNode } from 'react';
import MuiSwitch from '@mui/material/Switch';
import { StyledFormControlLabel } from './Switch.styles';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
  error?: boolean;
  labelPlacement?: 'start' | 'end' | 'top' | 'bottom';
}

export const Switch = memo(function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  error = false,
  labelPlacement = 'end',
}: SwitchProps) {
  return (
    <StyledFormControlLabel
      control={
        <MuiSwitch
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          slotProps={{
            switchBase: {
              className: error ? 'Mui-error' : undefined,
            },
          }}
        />
      }
      label={label}
      labelPlacement={labelPlacement}
    />
  );
});
