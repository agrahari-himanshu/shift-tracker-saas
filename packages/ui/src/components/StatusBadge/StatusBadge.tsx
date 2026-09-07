import { memo } from 'react';
import { StyledChip } from './StatusBadge.styles';

export interface StatusBadgeProps {
  label: string;
  color?: 'default' | 'success' | 'warning' | 'error' | 'info';
}

/**
 * Generic label+color chip (frontend TDD §3.1) — app-specific badge components
 * configure this, they don't reimplement it.
 */
export const StatusBadge = memo(function StatusBadge({ label, color = 'default' }: StatusBadgeProps) {
  return <StyledChip label={label} color={color} size="small" />;
});
