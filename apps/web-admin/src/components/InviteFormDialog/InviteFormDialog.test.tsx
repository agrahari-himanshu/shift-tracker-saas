import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { InviteFormDialog } from './InviteFormDialog';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('InviteFormDialog', () => {
  it('renders only an email field — no role selector, no restaurant picker (plan §1 narrowing)', () => {
    renderWithTheme(<InviteFormDialog open onSubmit={vi.fn()} onClose={vi.fn()} isSubmitting={false} />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/restaurant/i)).not.toBeInTheDocument();
  });

  it('calls onSubmit with the entered email, role implicitly OWNER', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithTheme(<InviteFormDialog open onSubmit={onSubmit} onClose={vi.fn()} isSubmitting={false} />);
    await user.type(screen.getByLabelText(/email/i), 'new-owner@acme.com');
    await user.click(screen.getByRole('button', { name: /send invite/i }));
    expect(onSubmit).toHaveBeenCalledWith({ invitedEmail: 'new-owner@acme.com', role: 'OWNER' });
  });

  it('calls onClose when cancel is clicked', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithTheme(<InviteFormDialog open onSubmit={vi.fn()} onClose={onClose} isSubmitting={false} />);
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
