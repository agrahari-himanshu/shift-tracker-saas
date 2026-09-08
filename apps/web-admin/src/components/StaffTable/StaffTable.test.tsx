import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { StaffTable } from './StaffTable';

const staffList = [
  { id: 's1', restaurantId: 'r1', companyId: 'c1', name: 'Alice', weeklyHourCap: 40, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01') },
  { id: 's2', restaurantId: 'r1', companyId: 'c1', name: 'Bob', weeklyHourCap: undefined, createdAt: new Date('2026-01-02'), updatedAt: new Date('2026-01-02') },
];

const renderWithTheme = (component: React.ReactNode) =>
  render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('StaffTable', () => {
  it('renders a row per staff member', () => {
    renderWithTheme(<StaffTable staffList={staffList} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
  });

  it('shows a loading state instead of the empty message while loading', () => {
    renderWithTheme(<StaffTable staffList={[]} isLoading onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('shows an empty state when there is no staff and it is not loading', () => {
    renderWithTheme(<StaffTable staffList={[]} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/no staff members yet/i)).toBeInTheDocument();
  });

  it('calls onEdit(id) and onDelete(id) from row actions', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    renderWithTheme(<StaffTable staffList={staffList} isLoading={false} onEdit={onEdit} onDelete={onDelete} />);

    const editButtons = screen.getAllByRole('button', { name: /edit/i });
    await user.click(editButtons[0]);
    expect(onEdit).toHaveBeenCalledWith('s1');

    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    await user.click(deleteButtons[0]);
    expect(onDelete).toHaveBeenCalledWith('s1');
  });
});
