import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { EnrollmentCodeForm } from './EnrollmentCodeForm';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('EnrollmentCodeForm', () => {
  it('calls onSubmit with the entered code', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<EnrollmentCodeForm isSubmitting={false} error={null} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/enrollment code/i), '482913');
    await user.click(screen.getByRole('button', { name: /connect/i }));

    expect(onSubmit).toHaveBeenCalledWith('482913');
  });

  it('renders the error message when provided', () => {
    renderWithTheme(
      <EnrollmentCodeForm isSubmitting={false} error="This code was already used." onSubmit={vi.fn()} />,
    );
    expect(screen.getByText('This code was already used.')).toBeInTheDocument();
  });

  it('disables the submit action while submitting', () => {
    renderWithTheme(<EnrollmentCodeForm isSubmitting error={null} onSubmit={vi.fn()} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('does not call onSubmit when the code is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<EnrollmentCodeForm isSubmitting={false} error={null} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /connect/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
