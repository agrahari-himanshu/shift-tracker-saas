import { useEffect, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, Loader, useTableFilters, useToast } from '@shift-tracker/ui';
import { useReporting } from '../../hooks/useReporting';
import { useRestaurantManagement } from '../../hooks/useRestaurantManagement';
import { PAYROLL_REPORT_SEARCH_FILTERS, PayrollReportTable } from '../../components/PayrollReportTable';
import { ReportDateRangePicker, localDateToUtcEndOfDay, localDateToUtcStartOfDay } from '../../components/ReportDateRangePicker';
import { Header, Root, Toolbar } from './PayrollReportView.styles';

export interface PayrollReportViewProps {
  restaurantId: string;
}

interface LocalDateRange {
  startDate: string;
  endDate: string;
}

const todayLocalDate = () => new Date().toISOString().slice(0, 10);

const startOfCurrentMonthLocalDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
};

const DEFAULT_RANGE: LocalDateRange = {
  startDate: startOfCurrentMonthLocalDate(),
  endDate: todayLocalDate(),
};

/**
 * Composes `useReporting` (the one composed hook, frontend TDD §11) +
 * `ReportDateRangePicker` + `PayrollReportTable`. Owns the selected date
 * range as local UI state (not domain state, frontend TDD §5) — the range
 * only becomes a fetch once the user hits "Apply" inside the picker.
 *
 * Also resolves restaurant identity itself (`useRestaurantManagement()`,
 * find-by-id, loading/not-found branching) — the same read-only use of that
 * composed hook `PayrollPolicySettingsView` uses, so the Page stays a plain
 * route-param pass-through (frontend TDD §5).
 */
export function PayrollReportView({ restaurantId }: PayrollReportViewProps) {
  const { restaurantList, isLoading: isRestaurantLoading } = useRestaurantManagement();
  const restaurant = restaurantList.find((r) => r.id === restaurantId);

  const [startDate, setStartDate] = useState(DEFAULT_RANGE.startDate);
  const [endDate, setEndDate] = useState(DEFAULT_RANGE.endDate);
  const [appliedRange, setAppliedRange] = useState<LocalDateRange>(DEFAULT_RANGE);
  const [isExporting, setIsExporting] = useState(false);
  const [fetchError, setFetchError] = useState<string | undefined>(undefined);
  const toast = useToast();

  const { payrollReport, isPayrollLoading, fetchPayrollReport, exportCsv } = useReporting(null, restaurantId);
  const payrollRows = payrollReport?.rows ?? [];
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    payrollRows,
    PAYROLL_REPORT_SEARCH_FILTERS,
  );

  const timezone = restaurant?.timezone;

  useEffect(() => {
    if (!timezone) return;
    fetchPayrollReport({
      startDate: localDateToUtcStartOfDay(DEFAULT_RANGE.startDate, timezone),
      endDate: localDateToUtcEndOfDay(DEFAULT_RANGE.endDate, timezone),
    }).catch(() => {
      setFetchError('Failed to load payroll report');
      toast.show('Failed to load payroll report', 'error');
    });
    // Fetch the default range once the restaurant/timezone resolves —
    // subsequent fetches are driven exclusively by the picker's explicit
    // "Apply" (TDD §18.2's shared rate-limit bucket).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timezone]);

  const handleApply = async (range: LocalDateRange) => {
    setFetchError(undefined);
    try {
      await fetchPayrollReport(range);
      setAppliedRange({ startDate, endDate });
    } catch {
      setFetchError('Failed to load payroll report');
      toast.show('Failed to load payroll report', 'error');
    }
  };

  const handleExport = async () => {
    if (!timezone) return;
    setIsExporting(true);
    try {
      await exportCsv({
        startDate: localDateToUtcStartOfDay(appliedRange.startDate, timezone),
        endDate: localDateToUtcEndOfDay(appliedRange.endDate, timezone),
      });
    } catch {
      toast.show('Failed to export payroll report', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  if (isRestaurantLoading) return <Loader label="Loading restaurant…" />;
  if (!restaurant) return null;

  return (
    <Root>
      <Header>
        <Typography variant="h6">Payroll report</Typography>
      </Header>
      <Toolbar>
        <ReportDateRangePicker
          timezone={restaurant.timezone}
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onApply={handleApply}
          error={fetchError}
          disabled={isPayrollLoading}
        />
        <Button variant="outlined" onClick={handleExport} disabled={isExporting || isPayrollLoading}>
          Export CSV
        </Button>
      </Toolbar>
      <PayrollReportTable
        rows={filteredRows}
        isLoading={isPayrollLoading}
        filterValues={filterValues}
        onFilterChange={setFilterValue}
        onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
      />
    </Root>
  );
}
