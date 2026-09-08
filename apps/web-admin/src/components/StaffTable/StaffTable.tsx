import { memo } from 'react';
import { Button, DataTable, DataTableColumn } from '@shift-tracker/ui';
import type { StaffResponseDto } from '@shift-tracker/types';
import { RowActions } from './StaffTable.styles';

export interface StaffTableProps {
  staffList: StaffResponseDto[];
  isLoading: boolean;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no fetching. Renders
 * `staffList` via `DataTable` (packages/ui); `isLoading` only decides which
 * empty-state message to show, per Task 8's spec — the caller (View) owns the
 * actual fetch that produced `staffList`.
 */
export const StaffTable = memo(function StaffTable({ staffList, isLoading, onEdit, onDelete }: StaffTableProps) {
  const columns: DataTableColumn<StaffResponseDto>[] = [
    { key: 'name', label: 'Name' },
    {
      key: 'weeklyHourCap',
      label: 'Weekly hour cap',
      render: (staff) => (staff.weeklyHourCap != null ? `${staff.weeklyHourCap} hrs` : 'No cap'),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={staffList}
      getRowKey={(staff) => staff.id}
      emptyMessage={isLoading ? 'Loading…' : 'No staff members yet.'}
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
