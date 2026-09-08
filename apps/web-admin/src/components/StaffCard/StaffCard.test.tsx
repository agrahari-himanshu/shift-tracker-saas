import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { StaffCard } from './StaffCard';

const staff = {
  id: 's1',
  restaurantId: 'r1',
  companyId: 'c1',
  name: 'Alice',
  weeklyHourCap: 40,
  createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'),
};

const renderWithTheme = (component: React.ReactNode) =>
  render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('StaffCard', () => {
  it('renders the staff name and weekly hour cap', () => {
    renderWithTheme(<StaffCard staff={staff} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText(/40/)).toBeInTheDocument();
  });

  it('renders without a weekly hour cap', () => {
    renderWithTheme(<StaffCard staff={{ ...staff, weeklyHourCap: undefined }} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText(/no hour cap/i)).toBeInTheDocument();
  });

  it('calls onEdit(id) when the edit button is clicked', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    renderWithTheme(<StaffCard staff={staff} onEdit={onEdit} onDelete={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /edit/i }));
    expect(onEdit).toHaveBeenCalledWith('s1');
  });

  it('calls onDelete(id) when the delete button is clicked', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    renderWithTheme(<StaffCard staff={staff} onEdit={vi.fn()} onDelete={onDelete} />);
    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith('s1');
  });
});
