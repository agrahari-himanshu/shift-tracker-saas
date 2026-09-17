import { memo } from 'react';
import { Button, DataTable, DataTableColumn } from '@shift-tracker/ui';
import type { RestaurantResponseDto } from '@shift-tracker/types';
import { RowActions } from './RestaurantTable.styles';

export interface RestaurantTableProps {
  restaurantList: RestaurantResponseDto[];
  isLoading: boolean;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onSchedule: (id: string) => void;
  onStaff: (id: string) => void;
  onPayrollReport: (id: string) => void;
  onDevices: (id: string) => void;
  onTimeLogs: (id: string) => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no fetching. Renders
 * `restaurantList` via `DataTable` (packages/ui); `isLoading` only decides
 * which empty-state message to show.
 */
export const RestaurantTable = memo(function RestaurantTable({
  restaurantList,
  isLoading,
  onEdit,
  onDelete,
  onSchedule,
  onStaff,
  onPayrollReport,
  onDevices,
  onTimeLogs,
}: RestaurantTableProps) {
  const columns: DataTableColumn<RestaurantResponseDto>[] = [
    { key: 'name', label: 'Name' },
    { key: 'address', label: 'Address' },
    { key: 'timezone', label: 'Timezone' },
  ];

  return (
    <DataTable
      columns={columns}
      rows={restaurantList}
      getRowKey={(restaurant) => restaurant.id}
      emptyMessage={isLoading ? 'Loading…' : 'No restaurants yet.'}
      renderRowActions={(restaurant) => (
        <RowActions>
          <Button variant="text" onClick={() => onStaff(restaurant.id)}>
            Staff
          </Button>
          <Button variant="text" onClick={() => onSchedule(restaurant.id)}>
            Schedule
          </Button>
          <Button variant="text" onClick={() => onTimeLogs(restaurant.id)}>
            Time Logs
          </Button>
          <Button variant="text" onClick={() => onDevices(restaurant.id)}>
            Devices
          </Button>
          <Button variant="text" onClick={() => onPayrollReport(restaurant.id)}>
            Payroll report
          </Button>
          <Button variant="text" onClick={() => onEdit(restaurant.id)}>
            Edit
          </Button>
          <Button variant="text" color="error" onClick={() => onDelete(restaurant.id)}>
            Delete
          </Button>
        </RowActions>
      )}
    />
  );
});
