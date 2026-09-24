import type { Meta, StoryObj } from '@storybook/react';
import { DataTable, DataTableColumn } from './DataTable';

interface Row {
  id: string;
  name: string;
  status: string;
}

const columns: DataTableColumn<Row>[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'status', label: 'Status' },
];

const rows: Row[] = [
  { id: '1', name: 'Acme Co', status: 'ACTIVE' },
  { id: '2', name: 'Beta Inc', status: 'SUSPENDED' },
];

const meta: Meta<typeof DataTable> = {
  title: 'Components/DataTable',
  component: DataTable,
};
export default meta;

type Story = StoryObj<typeof DataTable<Row>>;

export const Default: Story = {
  args: { columns, rows, getRowKey: (row: Row) => row.id },
};

export const Empty: Story = {
  args: { columns, rows: [], getRowKey: (row: Row) => row.id, emptyMessage: 'No companies yet' },
};

const largeRows: Row[] = Array.from({ length: 500 }, (_, index) => ({
  id: `row-${index}`,
  name: `Staff Member ${index}`,
  status: index % 3 === 0 ? 'ACTIVE' : index % 3 === 1 ? 'SUSPENDED' : 'PENDING',
}));

/**
 * Demonstrates the `virtualize` opt-in (frontend TDD §7.2) against a 500-row
 * dataset — only rows near the visible viewport are mounted, with row
 * heights measured (not assumed fixed) via `@tanstack/react-virtual`'s
 * `measureElement`. `containerHeight` bounds the scroll viewport.
 */
export const VirtualizedLargeDataset: Story = {
  args: {
    columns,
    rows: largeRows,
    getRowKey: (row: Row) => row.id,
    virtualize: true,
    containerHeight: 60,
  },
};
