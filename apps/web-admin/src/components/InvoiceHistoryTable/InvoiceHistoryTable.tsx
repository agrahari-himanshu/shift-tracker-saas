import { memo } from 'react';
import { DataTable, DataTableColumn, StatusBadge } from '@shift-tracker/ui';
import type { InvoiceResponseDto } from '@shift-tracker/types';

export interface InvoiceHistoryTableProps {
  invoices: InvoiceResponseDto[];
  isLoading: boolean;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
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
 * Pure — paginated `Invoice` history (BILLING_FDD §4/§9), configuring the shared `DataTable`
 * (packages/ui) with invoice-specific columns, matching `PayrollReportTable`/`RestaurantTable`'s
 * existing convention. `page`/`pageCount`/`onPageChange` are owned by the caller's
 * `useBillingSettings` state, not this component.
 */
export const InvoiceHistoryTable = memo(function InvoiceHistoryTable({
  invoices,
  isLoading,
  page,
  pageCount,
  onPageChange,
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
    />
  );
});
