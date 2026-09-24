import type { Meta, StoryObj } from '@storybook/react';
import { useTableFilters } from '@shift-tracker/ui';
import type { StaffResponseDto } from '@shift-tracker/types';
import { STAFF_SEARCH_FILTERS, StaffTable } from './StaffTable';

const meta: Meta<typeof StaffTable> = {
  title: 'Components/StaffTable',
  component: StaffTable,
};
export default meta;

type Story = StoryObj<typeof StaffTable>;

const staffList: StaffResponseDto[] = [
  {
    id: 's1',
    restaurantId: 'r1',
    companyId: 'c1',
    name: 'Alice Rivera',
    weeklyHourCap: 40,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  },
  {
    id: 's2',
    restaurantId: 'r1',
    companyId: 'c1',
    name: 'Bob Okafor',
    weeklyHourCap: undefined,
    createdAt: new Date('2026-01-02'),
    updatedAt: new Date('2026-01-02'),
  },
];

export const Default: Story = {
  args: { staffList, isLoading: false, onEdit: () => {}, onDelete: () => {} },
};

export const Loading: Story = {
  args: { staffList: [], isLoading: true, onEdit: () => {}, onDelete: () => {} },
};

export const Empty: Story = {
  args: { staffList: [], isLoading: false, onEdit: () => {}, onDelete: () => {} },
};

function WithSearchExample() {
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    staffList,
    STAFF_SEARCH_FILTERS,
  );

  return (
    <StaffTable
      staffList={filteredRows}
      isLoading={false}
      onEdit={() => {}}
      onDelete={() => {}}
      filterValues={filterValues}
      onFilterChange={setFilterValue}
      onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
    />
  );
}

export const WithSearch: Story = {
  render: () => <WithSearchExample />,
};

/** The design system's two-phase empty state — an active search matching zero
 * rows keeps the search box and column headers visible instead of collapsing
 * entirely, unlike the never-had-data `Empty` story above. */
export const SearchToNoResults: Story = {
  args: {
    staffList: [],
    isLoading: false,
    onEdit: () => {},
    onDelete: () => {},
    filterValues: { q: 'no such staff member' },
    onFilterChange: () => {},
  },
};
