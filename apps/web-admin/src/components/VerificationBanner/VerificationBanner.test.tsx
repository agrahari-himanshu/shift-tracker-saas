import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { VerificationBanner } from './VerificationBanner';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('VerificationBanner', () => {
  it('renders a prompt to verify and a resend action', () => {
    renderWithTheme(<VerificationBanner isSending={false} onResend={vi.fn()} />);
    expect(screen.getByText(/verify your email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resend/i })).toBeInTheDocument();
  });

  it('calls onResend when the resend button is clicked', async () => {
    const user = userEvent.setup();
    const onResend = vi.fn();
    renderWithTheme(<VerificationBanner isSending={false} onResend={onResend} />);
    await user.click(screen.getByRole('button', { name: /resend/i }));
    expect(onResend).toHaveBeenCalledOnce();
  });

  it('disables the resend button while isSending is true', () => {
    renderWithTheme(<VerificationBanner isSending onResend={vi.fn()} />);
    expect(screen.getByRole('button', { name: /resend/i })).toBeDisabled();
  });

  it('shows a confirmation message when justSent is true', () => {
    renderWithTheme(<VerificationBanner isSending={false} justSent onResend={vi.fn()} />);
    expect(screen.getByText(/sent/i)).toBeInTheDocument();
  });
});
