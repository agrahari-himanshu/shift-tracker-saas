import type { Meta, StoryObj } from '@storybook/react';
import { useTableFilters } from '@shift-tracker/ui';
import type { RestaurantResponseDto } from '@shift-tracker/types';
import { RESTAURANT_SEARCH_FILTERS, RestaurantTable } from './RestaurantTable';

const meta: Meta<typeof RestaurantTable> = {
  title: 'Components/RestaurantTable',
  component: RestaurantTable,
};
export default meta;

type Story = StoryObj<typeof RestaurantTable>;

const restaurantList: RestaurantResponseDto[] = [
  {
    id: 'r1',
    companyId: 'c1',
    name: 'Main St',
    address: '123 Main St',
    timezone: 'America/New_York',
    deviceAuthRequired: false,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  },
  {
    id: 'r2',
    companyId: 'c1',
    name: 'Uptown',
    address: '456 Uptown Ave',
    timezone: 'America/Chicago',
    deviceAuthRequired: true,
    createdAt: new Date('2026-01-02'),
    updatedAt: new Date('2026-01-02'),
  },
];

const noopHandlers = {
  onEdit: () => {},
  onDelete: () => {},
  onSchedule: () => {},
  onStaff: () => {},
  onPayrollReport: () => {},
  onDevices: () => {},
  onTimeLogs: () => {},
};

export const Default: Story = {
  args: { restaurantList, isLoading: false, ...noopHandlers },
};

export const Loading: Story = {
  args: { restaurantList: [], isLoading: true, ...noopHandlers },
};

export const Empty: Story = {
  args: { restaurantList: [], isLoading: false, ...noopHandlers },
};

function WithSearchExample() {
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    restaurantList,
    RESTAURANT_SEARCH_FILTERS,
  );

  return (
    <RestaurantTable
      restaurantList={filteredRows}
      isLoading={false}
      {...noopHandlers}
      filterValues={filterValues}
      onFilterChange={setFilterValue}
      onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
    />
  );
}

export const WithSearch: Story = {
  render: () => <WithSearchExample />,
};

export const SearchToNoResults: Story = {
  args: {
    restaurantList: [],
    isLoading: false,
    ...noopHandlers,
    filterValues: { q: 'no such restaurant' },
    onFilterChange: () => {},
  },
};
