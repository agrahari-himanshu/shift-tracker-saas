import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { RestaurantForm } from './RestaurantForm';

const renderWithTheme = (component: React.ReactNode) =>
  render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('RestaurantForm', () => {
  it('renders name, address, and timezone fields', () => {
    renderWithTheme(<RestaurantForm isSubmitting={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/timezone/i)).toBeInTheDocument();
  });

  it('submits with the correct shape', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<RestaurantForm isSubmitting={false} onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText(/name/i), 'Downtown');
    await user.type(screen.getByLabelText(/address/i), '789 Downtown Rd');
    await user.type(screen.getByLabelText(/timezone/i), 'America/Denver');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Downtown',
      address: '789 Downtown Rd',
      timezone: 'America/Denver',
    });
  });

  it('shows a validation error when name is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<RestaurantForm isSubmitting={false} onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText(/address/i), '789 Downtown Rd');
    await user.type(screen.getByLabelText(/timezone/i), 'America/Denver');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('prefills fields from initialValues for edit mode', () => {
    renderWithTheme(
      <RestaurantForm
        initialValues={{ name: 'Main St', address: '123 Main St', timezone: 'America/New_York' }}
        isSubmitting={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/name/i)).toHaveValue('Main St');
    expect(screen.getByLabelText(/address/i)).toHaveValue('123 Main St');
    expect(screen.getByLabelText(/timezone/i)).toHaveValue('America/New_York');
  });
});
