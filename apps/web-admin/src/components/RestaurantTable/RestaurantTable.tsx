import { memo } from 'react';
import {
  Button,
  DataTable,
  DataTableColumn,
  DataTableFilterDef,
  DataTableFilterValues,
} from '@shift-tracker/ui';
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
  filterValues?: DataTableFilterValues;
  onFilterChange?: (key: string, value: string) => void;
  onFiltersReset?: () => void;
}

const columns: DataTableColumn<RestaurantResponseDto>[] = [
  { key: 'name', label: 'Name' },
  { key: 'address', label: 'Address' },
  { key: 'timezone', label: 'Timezone' },
];

/** Search filter over name/address/timezone (frontend TDD §7.2 revision note, 2026-09-24) —
 * a module const, beside `columns`, so it's a stable reference for `useTableFilters`. */
export const RESTAURANT_SEARCH_FILTERS: DataTableFilterDef<RestaurantResponseDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search restaurants',
    placeholder: 'Search by name, address, or timezone…',
    matches: (restaurant, value) => {
      const needle = value.toLowerCase();
      return (
        restaurant.name.toLowerCase().includes(needle) ||
        restaurant.address.toLowerCase().includes(needle) ||
        restaurant.timezone.toLowerCase().includes(needle)
      );
    },
  },
];

/**
 * Pure component (frontend TDD §3) — no context, no fetching. Renders
 * `restaurantList` via `DataTable` (packages/ui); `isLoading` only decides
 * which empty-state message to show. Per frontend TDD §7.1, the caller
 * (View) owns the `useTableFilters` state behind `filterValues`/
 * `onFilterChange`/`onFiltersReset` — this component only owns
 * `RESTAURANT_SEARCH_FILTERS` itself.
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
  filterValues,
  onFilterChange,
  onFiltersReset,
}: RestaurantTableProps) {
  return (
    <DataTable
      columns={columns}
      rows={restaurantList}
      getRowKey={(restaurant) => restaurant.id}
      emptyMessage={isLoading ? 'Loading…' : 'No restaurants yet.'}
      filters={RESTAURANT_SEARCH_FILTERS}
      filterValues={filterValues}
      onFilterChange={onFilterChange}
      onFiltersReset={onFiltersReset}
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
