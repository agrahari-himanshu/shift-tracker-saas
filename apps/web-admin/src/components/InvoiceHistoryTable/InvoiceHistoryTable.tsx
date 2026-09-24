import { memo } from 'react';
import {
  DataTable,
  DataTableColumn,
  DataTableFilterDef,
  DataTableFilterValues,
  StatusBadge,
} from '@shift-tracker/ui';
import type { InvoiceResponseDto } from '@shift-tracker/types';

export interface InvoiceHistoryTableProps {
  invoices: InvoiceResponseDto[];
  isLoading: boolean;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  filterValues?: DataTableFilterValues;
  onFilterChange?: (key: string, value: string) => void;
  onFiltersReset?: () => void;
}

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  PAID: 'success',
  PENDING: 'info',
  FAILED: 'error',
  VOID: 'default',
};

const columns: DataTableColumn<InvoiceResponseDto>[] = [
  { key: 'issuedAt', label: 'Issued', render: (invoice) => new Date(invoice.issuedAt).toLocaleDateString() },
  { key: 'amount', label: 'Amount', render: (invoice) => `${invoice.amount} ${invoice.currency}` },
  {
    key: 'status',
    label: 'Status',
    render: (invoice) => <StatusBadge label={invoice.status} color={STATUS_COLOR[invoice.status] ?? 'default'} />,
  },
  {
    key: 'paidAt',
    label: 'Paid',
    render: (invoice) => (invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString() : '—'),
  },
];

/**
 * Search over status/amount/currency, labelled "Search this page" — `invoices`
 * is server-paginated (`useBillingSettings` → `billingService.listInvoices`),
 * so this only ever sees the current page, never the full invoice history
 * (frontend TDD §7.2 revision note, 2026-09-24).
 */
export const INVOICE_HISTORY_SEARCH_FILTERS: DataTableFilterDef<InvoiceResponseDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search this page',
    placeholder: 'Search by status or amount…',
    matches: (invoice, value) => {
      const needle = value.toLowerCase();
      const amountText = `${invoice.amount} ${invoice.currency}`.toLowerCase();
      return invoice.status.toLowerCase().includes(needle) || amountText.includes(needle);
    },
  },
];

/**
 * Pure — paginated `Invoice` history (BILLING_FDD §4/§9), configuring the shared `DataTable`
 * (packages/ui) with invoice-specific columns, matching `PayrollReportTable`/`RestaurantTable`'s
 * existing convention. `page`/`pageCount`/`onPageChange` are owned by the caller's
 * `useBillingSettings` state, not this component — as is the `useTableFilters` state behind
 * `filterValues`/`onFilterChange`/`onFiltersReset` (§7.1).
 */
export const InvoiceHistoryTable = memo(function InvoiceHistoryTable({
  invoices,
  isLoading,
  page,
  pageCount,
  onPageChange,
  filterValues,
  onFilterChange,
  onFiltersReset,
}: InvoiceHistoryTableProps) {
  return (
    <DataTable
      columns={columns}
      rows={invoices}
      getRowKey={(invoice) => invoice.id}
      page={page}
      pageCount={pageCount}
      onPageChange={onPageChange}
      emptyMessage={isLoading ? 'Loading…' : 'No invoices yet.'}
      filters={INVOICE_HISTORY_SEARCH_FILTERS}
      filterValues={filterValues}
      onFilterChange={onFilterChange}
      onFiltersReset={onFiltersReset}
    />
  );
});
