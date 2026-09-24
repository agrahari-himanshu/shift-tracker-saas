import type { Meta, StoryObj } from '@storybook/react';
import { useTableFilters } from '@shift-tracker/ui';
import { INVOICE_HISTORY_SEARCH_FILTERS, InvoiceHistoryTable } from './InvoiceHistoryTable';

const meta: Meta<typeof InvoiceHistoryTable> = {
  title: 'Components/InvoiceHistoryTable',
  component: InvoiceHistoryTable,
};
export default meta;

type Story = StoryObj<typeof InvoiceHistoryTable>;

const invoices = [
  {
    id: 'inv-1',
    provider: 'STRIPE' as const,
    amount: '49.00',
    subtotalAmount: '45.00',
    taxAmount: '4.00',
    currency: 'USD',
    status: 'PAID' as const,
    issuedAt: new Date('2026-08-01'),
    paidAt: new Date('2026-08-01'),
  },
  {
    id: 'inv-2',
    provider: 'STRIPE' as const,
    amount: '49.00',
    subtotalAmount: '45.00',
    taxAmount: '4.00',
    currency: 'USD',
    status: 'PENDING' as const,
    issuedAt: new Date('2026-09-01'),
    paidAt: null,
  },
];

export const Default: Story = {
  args: { invoices, isLoading: false, page: 0, pageCount: 1, onPageChange: () => {} },
};

export const Empty: Story = {
  args: { invoices: [], isLoading: false, page: 0, pageCount: 1, onPageChange: () => {} },
};

export const Loading: Story = {
  args: { invoices: [], isLoading: true, page: 0, pageCount: 1, onPageChange: () => {} },
};

function WithSearchExample() {
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    invoices,
    INVOICE_HISTORY_SEARCH_FILTERS,
  );

  return (
    <InvoiceHistoryTable
      invoices={filteredRows}
      isLoading={false}
      page={0}
      pageCount={1}
      onPageChange={() => {}}
      filterValues={filterValues}
      onFilterChange={setFilterValue}
      onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
    />
  );
}

/** Labelled "Search this page" — `invoices` here is only ever the current
 * server-paginated page, never the full invoice history. */
export const WithSearch: Story = {
  render: () => <WithSearchExample />,
};

export const SearchToNoResults: Story = {
  args: {
    invoices: [],
    isLoading: false,
    page: 0,
    pageCount: 1,
    onPageChange: () => {},
    filterValues: { q: 'no such status' },
    onFilterChange: () => {},
  },
};
