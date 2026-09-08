import { memo } from 'react';
import { Root } from './ClockActionButton.styles';

export type ClockStatus = 'CLOCKED_OUT' | 'CLOCKED_IN' | 'ON_BREAK';

export interface ClockActionButtonProps {
  status: ClockStatus;
  isLoading: boolean;
  disabled?: boolean;
  onAction: () => void;
}

const CONFIG: Record<ClockStatus, { label: string; color: 'primary' | 'error' | 'warning' }> = {
  CLOCKED_OUT: { label: 'Clock In', color: 'primary' },
  CLOCKED_IN: { label: 'Clock Out', color: 'error' },
  ON_BREAK: { label: 'End Break', color: 'warning' },
};

/**
 * Pure — single button whose label/color are derived from `status` (frontend
 * TDD §3.3): the kiosk never has more than one valid *primary* next action,
 * so this is one component with a status prop rather than several buttons
 * behind conditional rendering.
 */
export const ClockActionButton = memo(function ClockActionButton({ status, isLoading, disabled, onAction }: ClockActionButtonProps) {
  const { label, color } = CONFIG[status];
  return (
    <Root variant="contained" color={color} isLoading={isLoading} disabled={disabled} onClick={onAction}>
      {label}
    </Root>
  );
});
