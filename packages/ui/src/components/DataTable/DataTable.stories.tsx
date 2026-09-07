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
