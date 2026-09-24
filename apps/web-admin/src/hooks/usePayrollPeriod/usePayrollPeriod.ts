import { useCallback, useEffect, useState } from 'react';
import type { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { payrollPeriodService } from '../../services/payrollPeriodService';

/**
 * Composed hook (frontend TDD §4.2) — resolves "today's" `PayrollPeriod` for a
 * restaurant and owns the lock/reopen (unlock) actions on it. No raw `constate`
 * context: same "single-record, low-churn, no WS event" shape as `usePayrollPolicy`
 * (there is no `payroll_period.*` entry in the backend TDD §10 WS catalog), so this
 * mirrors that hook's structure rather than inventing a new one.
 *
 * Deliberately simple per product-owner's "don't over-build" instruction (C3): this
 * queries `coveringDate=<now>` once and exposes a single period covering the current
 * moment, not a full period list/picker — the `TimeLogsEditorView` badge only needs
 * to answer "is today's period open or locked."
 */
export function usePayrollPeriod(restaurantId: string) {
  const [period, setPeriod] = useState<PayrollPeriodResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const coveringDate = new Date().toISOString();
      const [current] = await payrollPeriodService.listPeriods(restaurantId, coveringDate);
      setPeriod(current ?? null);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const lock = useCallback(async () => {
    if (!period) return;
    const updated = await payrollPeriodService.lock(period.id);
    setPeriod(updated);
  }, [period]);

  const reopen = useCallback(async () => {
    if (!period) return;
    const updated = await payrollPeriodService.reopen(period.id);
    setPeriod(updated);
  }, [period]);

  return { period, isLoading, lock, reopen, refetch };
}
