import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { StaffForm } from './StaffForm';

const renderWithTheme = (component: React.ReactNode) =>
  render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('StaffForm', () => {
  it('renders name, pin, and weekly hour cap fields', () => {
    renderWithTheme(<StaffForm isSubmitting={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/pin/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/weekly hour cap/i)).toBeInTheDocument();
  });

  it('shows the PIN plaintext-to-backend note', () => {
    renderWithTheme(<StaffForm isSubmitting={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText(/hashed/i)).toBeInTheDocument();
  });

  it('submits with the correct shape', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<StaffForm isSubmitting={false} onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText(/name/i), 'Carol');
    await user.type(screen.getByLabelText(/pin/i), '4321');
    await user.type(screen.getByLabelText(/weekly hour cap/i), '35');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Carol', pin: '4321', weeklyHourCap: 35 });
  });

  it('shows a validation error when name is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<StaffForm isSubmitting={false} onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText(/pin/i), '4321');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('prefills fields from initialValues for edit mode', () => {
    renderWithTheme(
      <StaffForm
        initialValues={{ name: 'Alice', weeklyHourCap: 40 }}
        isSubmitting={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/name/i)).toHaveValue('Alice');
    expect(screen.getByLabelText(/weekly hour cap/i)).toHaveValue('40');
  });
});
