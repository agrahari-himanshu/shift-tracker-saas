import { memo, MouseEvent } from 'react';
import MuiToggleButton from '@mui/material/ToggleButton';
import { StyledToggleButtonGroup } from './ToggleButtonGroup.styles';

export interface ToggleOption {
  value: string;
  label: string;
}

export interface ToggleButtonGroupProps {
  value: string;
  options: ToggleOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * Molecule (frontend TDD §3.2 — backs `PayrollPolicyForm`'s explicit
 * "company/restaurant scope toggle"). Pure: exclusive single-select, `null`
 * (deselecting the active option) is ignored — a toggle group always has a
 * value, per MUI's `exclusive` mode contract.
 */
export const ToggleButtonGroup = memo(function ToggleButtonGroup({
  value,
  options,
  onChange,
  disabled = false,
}: ToggleButtonGroupProps) {
  return (
    <StyledToggleButtonGroup
      value={value}
      exclusive
      disabled={disabled}
      onChange={(_event: MouseEvent<HTMLElement>, newValue: string | null) => {
        if (newValue !== null) onChange(newValue);
      }}
    >
      {options.map((option) => (
        <MuiToggleButton key={option.value} value={option.value}>
          {option.label}
        </MuiToggleButton>
      ))}
    </StyledToggleButtonGroup>
  );
});
