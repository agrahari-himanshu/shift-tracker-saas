import { memo } from 'react';
import { Button, StatusBadge } from '@shift-tracker/ui';
import type { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { Root } from './PayrollPeriodStatus.styles';

export interface PayrollPeriodStatusProps {
  /** The `PayrollPeriod` covering today, or `null` when no period has been created yet. */
  period: PayrollPeriodResponseDto | null;
  /** OWNER-only gate — resolved one layer up (the View), not read from context here. */
  canManage: boolean;
  isSubmitting: boolean;
  onLock: () => void;
  onReopen: () => void;
}

/**
 * Pure component (frontend TDD §3) — a `StatusBadge` (OPEN/LOCKED/no period) plus
 * exactly one action button, per product-owner's "don't over-build" instruction for
 * payroll-period locking (C3). No context reads, no fetching; `onLock`/`onReopen` are
 * callback props the caller wires to `usePayrollPeriod`.
 */
export const PayrollPeriodStatus = memo(function PayrollPeriodStatus({
  period,
  canManage,
  isSubmitting,
  onLock,
  onReopen,
}: PayrollPeriodStatusProps) {
  if (!period) {
    return (
      <Root>
        <StatusBadge label="No period" color="default" />
      </Root>
    );
  }

  const isLocked = period.status === 'LOCKED';

  return (
    <Root>
      <StatusBadge label={isLocked ? 'Locked' : 'Open'} color={isLocked ? 'warning' : 'success'} />
      {canManage ? (
        <Button
          variant="text"
          disabled={isSubmitting}
          onClick={isLocked ? onReopen : onLock}
        >
          {isLocked ? 'Reopen' : 'Lock'}
        </Button>
      ) : null}
    </Root>
  );
});
