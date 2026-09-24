import type { Meta, StoryObj } from '@storybook/react';
import { useTableFilters } from '@shift-tracker/ui';
import { PAYROLL_REPORT_SEARCH_FILTERS, PayrollReportTable } from './PayrollReportTable';

const meta: Meta<typeof PayrollReportTable> = {
  title: 'Components/PayrollReportTable',
  component: PayrollReportTable,
};
export default meta;

type Story = StoryObj<typeof PayrollReportTable>;

const rows = [
  { staffId: '1', staffName: 'Jamie Rivera', totalPaidMinutes: 2400, totalBreakMinutes: 180, timeLogCount: 10 },
  { staffId: '2', staffName: 'Sam Okafor', totalPaidMinutes: 1980, totalBreakMinutes: 120, timeLogCount: 8 },
];

export const Default: Story = { args: { rows, isLoading: false } };
export const Loading: Story = { args: { rows: [], isLoading: true } };
export const Empty: Story = { args: { rows: [], isLoading: false } };

function WithSearchExample() {
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    rows,
    PAYROLL_REPORT_SEARCH_FILTERS,
  );

  return (
    <PayrollReportTable
      rows={filteredRows}
      isLoading={false}
      filterValues={filterValues}
      onFilterChange={setFilterValue}
      onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
    />
  );
}

export const WithSearch: Story = {
  render: () => <WithSearchExample />,
};

/** The design system's two-phase empty state — an active search matching zero rows
 * keeps the search box and column headers visible instead of collapsing entirely. */
export const SearchToNoResults: Story = {
  args: {
    rows: [],
    isLoading: false,
    filterValues: { q: 'no such staff member' },
    onFilterChange: () => {},
  },
};
