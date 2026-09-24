import { memo } from 'react';
import {
  DataTable,
  DataTableColumn,
  DataTableFilterDef,
  DataTableFilterValues,
} from '@shift-tracker/ui';
import type { PayrollReportRowDto } from '@shift-tracker/types';

export interface PayrollReportTableProps {
  rows: PayrollReportRowDto[];
  isLoading: boolean;
  filterValues?: DataTableFilterValues;
  onFilterChange?: (key: string, value: string) => void;
  onFiltersReset?: () => void;
}

const columns: DataTableColumn<PayrollReportRowDto>[] = [
  { key: 'staffName', label: 'Staff' },
  { key: 'totalPaidMinutes', label: 'Paid minutes' },
  { key: 'totalBreakMinutes', label: 'Break minutes' },
  { key: 'timeLogCount', label: 'Time log count' },
];

/** Search-by-staff-name filter def (frontend TDD §7.2 revision note, 2026-09-24). */
export const PAYROLL_REPORT_SEARCH_FILTERS: DataTableFilterDef<PayrollReportRowDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search staff',
    placeholder: 'Search by staff name…',
    matches: (row, value) => row.staffName.toLowerCase().includes(value.toLowerCase()),
  },
];

/**
 * Pure component (frontend TDD §3/§11) — renders `PayrollReportRowDto[]` via
 * the shared `DataTable` (packages/ui), matching `RestaurantTable`/`StaffTable`'s
 * existing convention of configuring `DataTable` with feature-specific
 * columns rather than reimplementing a table. `virtualize` isn't wired here —
 * row count is one row per staff member, well under any threshold that would
 * need it (frontend TDD §7.2 is an opt-in the caller flips only if it
 * becomes necessary). Per §7.1, the caller owns the `useTableFilters` state
 * behind `filterValues`/`onFilterChange`/`onFiltersReset`.
 */
export const PayrollReportTable = memo(function PayrollReportTable({
  rows,
  isLoading,
  filterValues,
  onFilterChange,
  onFiltersReset,
}: PayrollReportTableProps) {
  return (
    <DataTable
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.staffId}
      emptyMessage={isLoading ? 'Loading…' : 'No payroll data for this range.'}
      filters={PAYROLL_REPORT_SEARCH_FILTERS}
      filterValues={filterValues}
      onFilterChange={onFilterChange}
      onFiltersReset={onFiltersReset}
    />
  );
});
