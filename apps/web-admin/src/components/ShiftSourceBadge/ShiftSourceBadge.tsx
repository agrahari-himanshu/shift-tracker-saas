import { memo } from 'react';
import { StatusBadge } from '@shift-tracker/ui';

export interface ShiftSourceBadgeProps {
  source: 'MANUAL' | 'AI_GENERATED';
}

/**
 * Pure component (frontend TDD §3.2). Configures the shared `StatusBadge` —
 * doesn't reimplement it.
 */
export const ShiftSourceBadge = memo(function ShiftSourceBadge({ source }: ShiftSourceBadgeProps) {
  return source === 'AI_GENERATED' ? (
    <StatusBadge label="AI generated" color="info" />
  ) : (
    <StatusBadge label="Manual" color="default" />
  );
});
