import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { RestaurantCard } from './RestaurantCard';

const restaurant = {
  id: 'r1',
  companyId: 'c1',
  name: 'Main St',
  address: '123 Main St',
  timezone: 'America/New_York',
  deviceAuthRequired: false,
  createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'),
};

const renderWithTheme = (component: React.ReactNode) =>
  render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('RestaurantCard', () => {
  it('renders name, address, and timezone', () => {
    renderWithTheme(<RestaurantCard restaurant={restaurant} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Main St')).toBeInTheDocument();
    expect(screen.getByText('123 Main St')).toBeInTheDocument();
    expect(screen.getByText('America/New_York')).toBeInTheDocument();
  });

  it('calls onEdit(id) when the edit button is clicked', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    renderWithTheme(<RestaurantCard restaurant={restaurant} onEdit={onEdit} onDelete={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /edit/i }));
    expect(onEdit).toHaveBeenCalledWith('r1');
  });

  it('calls onDelete(id) when the delete button is clicked', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    renderWithTheme(<RestaurantCard restaurant={restaurant} onEdit={vi.fn()} onDelete={onDelete} />);
    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith('r1');
  });
});
