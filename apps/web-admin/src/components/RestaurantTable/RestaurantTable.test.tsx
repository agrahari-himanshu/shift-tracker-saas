import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { RestaurantTable } from './RestaurantTable';

const restaurantList = [
  {
    id: 'r1',
    companyId: 'c1',
    name: 'Main St',
    address: '123 Main St',
    timezone: 'America/New_York',
    deviceAuthRequired: false,
    createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'),
  },
  {
    id: 'r2',
    companyId: 'c1',
    name: 'Uptown',
    address: '456 Uptown Ave',
    timezone: 'America/Chicago',
    deviceAuthRequired: true,
    createdAt: new Date('2026-01-02'), updatedAt: new Date('2026-01-02'),
  },
];

const renderWithTheme = (component: React.ReactNode) =>
  render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('RestaurantTable', () => {
  it('renders a row per restaurant', () => {
    renderWithTheme(
      <RestaurantTable restaurantList={restaurantList} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} onSchedule={vi.fn()} onStaff={vi.fn()} onPayrollReport={vi.fn()} onDevices={vi.fn()} onTimeLogs={vi.fn()} />,
    );
    expect(screen.getByText('Main St')).toBeInTheDocument();
    expect(screen.getByText('Uptown')).toBeInTheDocument();
  });

  it('shows a loading state instead of the empty message while loading', () => {
    renderWithTheme(<RestaurantTable restaurantList={[]} isLoading onEdit={vi.fn()} onDelete={vi.fn()} onSchedule={vi.fn()} onStaff={vi.fn()} onPayrollReport={vi.fn()} onDevices={vi.fn()} onTimeLogs={vi.fn()} />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('shows an empty state when there are no restaurants and it is not loading', () => {
    renderWithTheme(<RestaurantTable restaurantList={[]} isLoading={false} onEdit={vi.fn()} onDelete={vi.fn()} onSchedule={vi.fn()} onStaff={vi.fn()} onPayrollReport={vi.fn()} onDevices={vi.fn()} onTimeLogs={vi.fn()} />);
    expect(screen.getByText(/no restaurants yet/i)).toBeInTheDocument();
  });

  it('calls onEdit(id) and onDelete(id) from row actions', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    renderWithTheme(
      <RestaurantTable restaurantList={restaurantList} isLoading={false} onEdit={onEdit} onDelete={onDelete} onSchedule={vi.fn()} onStaff={vi.fn()} onPayrollReport={vi.fn()} onDevices={vi.fn()} onTimeLogs={vi.fn()} />,
    );

    const editButtons = screen.getAllByRole('button', { name: /edit/i });
    await user.click(editButtons[0]);
    expect(onEdit).toHaveBeenCalledWith('r1');

    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    await user.click(deleteButtons[0]);
    expect(onDelete).toHaveBeenCalledWith('r1');
  });

  it('calls onStaff(id) from row actions', async () => {
    const user = userEvent.setup();
    const onStaff = vi.fn();
    renderWithTheme(
      <RestaurantTable
        restaurantList={restaurantList}
        isLoading={false}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onSchedule={vi.fn()}
        onStaff={onStaff}
        onPayrollReport={vi.fn()}
        onDevices={vi.fn()}
        onTimeLogs={vi.fn()}
      />,
    );

    const staffButtons = screen.getAllByRole('button', { name: /staff/i });
    await user.click(staffButtons[0]);
    expect(onStaff).toHaveBeenCalledWith('r1');
  });
});
