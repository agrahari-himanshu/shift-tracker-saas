import { memo } from 'react';
import {
  Button,
  DataTable,
  DataTableColumn,
  DataTableFilterDef,
  DataTableFilterValues,
} from '@shift-tracker/ui';
import type { StaffResponseDto } from '@shift-tracker/types';
import { RowActions } from './StaffTable.styles';

export interface StaffTableProps {
  staffList: StaffResponseDto[];
  isLoading: boolean;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  filterValues?: DataTableFilterValues;
  onFilterChange?: (key: string, value: string) => void;
  onFiltersReset?: () => void;
}

const columns: DataTableColumn<StaffResponseDto>[] = [
  { key: 'name', label: 'Name' },
  {
    key: 'weeklyHourCap',
    label: 'Weekly hour cap',
    render: (staff) => (staff.weeklyHourCap != null ? `${staff.weeklyHourCap} hrs` : 'No cap'),
  },
];

/** Search-by-name filter def (frontend TDD §7.2 revision note, 2026-09-24) — a module const,
 * beside `columns`, so it's a stable reference for `useTableFilters`' `filters` dependency. */
export const STAFF_SEARCH_FILTERS: DataTableFilterDef<StaffResponseDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search staff',
    placeholder: 'Search by name…',
    matches: (staff, value) => staff.name.toLowerCase().includes(value.toLowerCase()),
  },
];

/**
 * Pure component (frontend TDD §3) — no context, no fetching. Renders
 * `staffList` via `DataTable` (packages/ui); `isLoading` only decides which
 * empty-state message to show, per Task 8's spec — the caller (View) owns the
 * actual fetch that produced `staffList`, and (per frontend TDD §7.1) owns
 * the `useTableFilters` state behind `filterValues`/`onFilterChange`/
 * `onFiltersReset` — this component only owns `STAFF_SEARCH_FILTERS` itself.
 */
export const StaffTable = memo(function StaffTable({
  staffList,
  isLoading,
  onEdit,
  onDelete,
  filterValues,
  onFilterChange,
  onFiltersReset,
}: StaffTableProps) {
  return (
    <DataTable
      columns={columns}
      rows={staffList}
      getRowKey={(staff) => staff.id}
      emptyMessage={isLoading ? 'Loading…' : 'No staff members yet.'}
      filters={STAFF_SEARCH_FILTERS}
      filterValues={filterValues}
      onFilterChange={onFilterChange}
      onFiltersReset={onFiltersReset}
      renderRowActions={(staff) => (
        <RowActions>
          <Button variant="text" onClick={() => onEdit(staff.id)}>
            Edit
          </Button>
          <Button variant="text" color="error" onClick={() => onDelete(staff.id)}>
            Delete
          </Button>
        </RowActions>
      )}
    />
  );
});
