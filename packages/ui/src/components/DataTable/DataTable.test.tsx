import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { DataTable, DataTableColumn } from './DataTable';

interface Row {
  id: string;
  name: string;
  status: string;
}

const rows: Row[] = [
  { id: '1', name: 'Acme Co', status: 'ACTIVE' },
  { id: '2', name: 'Beta Inc', status: 'SUSPENDED' },
];

const columns: DataTableColumn<Row>[] = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'status', label: 'Status' },
];

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('DataTable', () => {
  it('renders a header per column and a row per item', () => {
    renderWithTheme(<DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} />);
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Acme Co')).toBeInTheDocument();
    expect(screen.getByText('Beta Inc')).toBeInTheDocument();
  });

  it('renders the empty state when rows is empty', () => {
    renderWithTheme(<DataTable columns={columns} rows={[]} getRowKey={(r) => r.id} emptyMessage="No companies yet" />);
    expect(screen.getByText('No companies yet')).toBeInTheDocument();
  });

  it('calls onSortChange with the column key when a sortable header is clicked', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    renderWithTheme(<DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} onSortChange={onSortChange} />);
    await user.click(screen.getByText('Name'));
    expect(onSortChange).toHaveBeenCalledWith('name');
  });

  it('renders row actions via the renderRowActions prop', () => {
    renderWithTheme(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        renderRowActions={(row) => <button>Suspend {row.name}</button>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Suspend Acme Co' })).toBeInTheDocument();
  });

  it('renders pagination controls and calls onPageChange', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    renderWithTheme(
      <DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} page={0} pageCount={3} onPageChange={onPageChange} />,
    );
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });
});
