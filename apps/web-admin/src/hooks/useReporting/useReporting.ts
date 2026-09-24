import { useCallback, useEffect, useState } from 'react';
import type { DashboardSummaryResponseDto, PayrollReportResponseDto } from '@shift-tracker/types';
import { reportingService, type ReportDateRangeParams } from '../../services/reportingService';

/**
 * Composed hook (frontend TDD §4.2/§11) — reporting isn't in the WS event
 * table (`StaffContext`/`ShiftContext`/`TimeLogContext`/`DeviceContext` are
 * the only WS-driven domains, backend TDD §10), so this is fetch-on-demand
 * only: no raw `constate` context, matching `usePayrollPolicy`'s documented
 * "low-churn, no WS event to react to" exception.
 *
 * `companyId` drives the dashboard summary (fetched on mount); `restaurantId`
 * drives the payroll report (fetched only on explicit `fetchPayrollReport`
 * call, never on every date-picker keystroke — TDD §18.2's shared
 * `throttle:report-export:<restaurantId>` bucket is 20 req/60s). Either id
 * may be omitted by a caller that only needs the other half.
 */
export function useReporting(companyId: string | null, restaurantId: string | null) {
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummaryResponseDto | null>(null);
  const [isDashboardLoading, setIsDashboardLoading] = useState(false);

  const [payrollReport, setPayrollReport] = useState<PayrollReportResponseDto | null>(null);
  const [isPayrollLoading, setIsPayrollLoading] = useState(false);

  const refetchDashboard = useCallback(async () => {
    if (!companyId) return;
    setIsDashboardLoading(true);
    try {
      const result = await reportingService.getDashboardSummary(companyId);
      setDashboardSummary(result);
    } finally {
      setIsDashboardLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    refetchDashboard();
  }, [refetchDashboard]);

  const fetchPayrollReport = useCallback(
    async (range: ReportDateRangeParams) => {
      if (!restaurantId) return;
      setIsPayrollLoading(true);
      try {
        const result = await reportingService.getPayrollReport(restaurantId, range);
        setPayrollReport(result);
      } finally {
        setIsPayrollLoading(false);
      }
    },
    [restaurantId],
  );

  /**
   * Frontend TDD §11's authenticated-blob-download pattern: `packages/api-client`
   * is the only layer that ever touches `apps/api`, even for a file download.
   * The object URL is revoked immediately after the synthetic click so it
   * doesn't leak — the browser only needs it for the instant of the download.
   */
  const exportCsv = useCallback(
    async (range: ReportDateRangeParams) => {
      if (!restaurantId) return;
      const blob = await reportingService.exportPayrollReportCsv(restaurantId, range);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `payroll-report-${restaurantId}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
    },
    [restaurantId],
  );

  return {
    dashboardSummary,
    isDashboardLoading,
    refetchDashboard,
    payrollReport,
    isPayrollLoading,
    fetchPayrollReport,
    exportCsv,
  };
}
