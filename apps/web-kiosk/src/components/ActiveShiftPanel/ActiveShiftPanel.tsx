import { memo } from 'react';
import { Typography } from '@mui/material';
import { StatusBadge } from '@shift-tracker/ui';
import type { ClockStatus } from '../ClockActionButton';
import { ElapsedText, Root } from './ActiveShiftPanel.styles';

export interface ActiveShiftPanelProps {
  staffName: string;
  /** Only the two "on shift" statuses are meaningful here — a clocked-out staff member has no active shift to display. */
  status: Extract<ClockStatus, 'CLOCKED_IN' | 'ON_BREAK'>;
  /** Pre-formatted elapsed-time string (`useElapsedTime(currentTimeLog.clockInAt).formatted`, computed by the View). */
  elapsedLabel: string;
}

const STATUS_LABEL: Record<ActiveShiftPanelProps['status'], string> = {
  CLOCKED_IN: 'Clocked In',
  ON_BREAK: 'On Break',
};

const STATUS_COLOR: Record<ActiveShiftPanelProps['status'], 'success' | 'warning'> = {
  CLOCKED_IN: 'success',
  ON_BREAK: 'warning',
};

/**
 * Pure — active-shift display (screen 3 of the kiosk flow): staff name,
 * elapsed time since clock-in, and a status badge. Takes the already-derived
 * elapsed label as a prop (the timer itself is the pure hook `useElapsedTime`,
 * owned by the View, per frontend TDD §7.1's "prop-stability is the View's job").
 */
export const ActiveShiftPanel = memo(function ActiveShiftPanel({ staffName, status, elapsedLabel }: ActiveShiftPanelProps) {
  return (
    <Root>
      <Typography variant="h5">{staffName}</Typography>
      <StatusBadge label={STATUS_LABEL[status]} color={STATUS_COLOR[status]} />
      <ElapsedText variant="h3">{elapsedLabel}</ElapsedText>
    </Root>
  );
});
