import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { ConfirmDialog } from './ConfirmDialog';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ConfirmDialog', () => {
  it('renders nothing to a screen reader when closed', () => {
    renderWithTheme(
      <ConfirmDialog open={false} title="Suspend company" description="Are you sure?" onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.queryByText('Suspend company')).not.toBeInTheDocument();
  });

  it('renders title and description when open', () => {
    renderWithTheme(
      <ConfirmDialog open title="Suspend company" description="Are you sure?" onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByText('Suspend company')).toBeInTheDocument();
    expect(screen.getByText('Are you sure?')).toBeInTheDocument();
  });

  it('calls onConfirm when the confirm button is clicked', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    renderWithTheme(
      <ConfirmDialog open title="Suspend" description="Sure?" confirmLabel="Suspend" onConfirm={onConfirm} onCancel={vi.fn()} />,
    );
    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('calls onCancel when the cancel button is clicked', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    renderWithTheme(<ConfirmDialog open title="Suspend" description="Sure?" onConfirm={vi.fn()} onCancel={onCancel} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('disables the confirm button while isConfirming is true', () => {
    renderWithTheme(
      <ConfirmDialog open title="Suspend" description="Sure?" confirmLabel="Suspend" isConfirming onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeDisabled();
  });
});
