import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ClockActionButton } from './ClockActionButton';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ClockActionButton', () => {
  it('shows "Clock In" when clocked out', () => {
    renderWithTheme(<ClockActionButton status="CLOCKED_OUT" isLoading={false} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: /clock in/i })).toBeInTheDocument();
  });

  it('shows "Clock Out" when clocked in', () => {
    renderWithTheme(<ClockActionButton status="CLOCKED_IN" isLoading={false} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: /clock out/i })).toBeInTheDocument();
  });

  it('shows "End Break" when on break', () => {
    renderWithTheme(<ClockActionButton status="ON_BREAK" isLoading={false} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: /end break/i })).toBeInTheDocument();
  });

  it('calls onAction when clicked', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    renderWithTheme(<ClockActionButton status="CLOCKED_OUT" isLoading={false} onAction={onAction} />);

    await user.click(screen.getByRole('button', { name: /clock in/i }));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('disables the button while isLoading', () => {
    renderWithTheme(<ClockActionButton status="CLOCKED_OUT" isLoading onAction={vi.fn()} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('disables the button when disabled is true without hiding its label', () => {
    renderWithTheme(<ClockActionButton status="CLOCKED_OUT" isLoading={false} disabled onAction={vi.fn()} />);
    const button = screen.getByRole('button', { name: /clock in/i });
    expect(button).toBeDisabled();
  });
});
