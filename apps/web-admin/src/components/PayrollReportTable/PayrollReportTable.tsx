import { memo } from 'react';
import { DataTable, DataTableColumn } from '@shift-tracker/ui';
import type { PayrollReportRowDto } from '@shift-tracker/types';

export interface PayrollReportTableProps {
  rows: PayrollReportRowDto[];
  isLoading: boolean;
}

const columns: DataTableColumn<PayrollReportRowDto>[] = [
  { key: 'staffName', label: 'Staff' },
  { key: 'totalPaidMinutes', label: 'Paid minutes' },
  { key: 'totalBreakMinutes', label: 'Break minutes' },
  { key: 'timeLogCount', label: 'Time log count' },
];

/**
 * Pure component (frontend TDD §3/§11) — renders `PayrollReportRowDto[]` via
 * the shared `DataTable` (packages/ui), matching `RestaurantTable`/`StaffTable`'s
 * existing convention of configuring `DataTable` with feature-specific
 * columns rather than reimplementing a table. `virtualize` isn't wired here —
 * row count is one row per staff member, well under any threshold that would
 * need it (frontend TDD §7.2 is an opt-in the caller flips only if it
 * becomes necessary).
 */
export const PayrollReportTable = memo(function PayrollReportTable({ rows, isLoading }: PayrollReportTableProps) {
  return (
    <DataTable
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.staffId}
      emptyMessage={isLoading ? 'Loading…' : 'No payroll data for this range.'}
    />
  );
});
