import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { AdminShellView } from './AdminShellView';
import { authService } from '../../services/authService';

vi.mock('../../services/authService', () => ({
  authService: {
    signup: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerificationEmail: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

const renderShell = (emailVerifiedAt: string | null) =>
  render(
    <ThemeProvider theme={theme}>
      <AuthProvider initialUser={{ id: 'u1', email: 'owner@acme.com', emailVerifiedAt, isPlatformAdmin: false, createdAt: '2026-01-01' }}>
        <AdminShellView>
          <div>Dashboard content</div>
        </AdminShellView>
      </AuthProvider>
    </ThemeProvider>,
  );

describe('AdminShellView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders children inside the shared AppShell', () => {
    renderShell(null);
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
  });

  it('shows the verification banner when the user is unverified (US-F1.3)', () => {
    renderShell(null);
    expect(screen.getByText(/verify your email/i)).toBeInTheDocument();
  });

  it('hides the verification banner once the user is verified', () => {
    renderShell('2026-02-01');
    expect(screen.queryByText(/verify your email/i)).not.toBeInTheDocument();
  });

  it('calls resendVerificationEmail when the banner resend button is clicked', async () => {
    const user = userEvent.setup();
    (authService.resendVerificationEmail as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderShell(null);
    await user.click(screen.getByRole('button', { name: /resend/i }));
    expect(authService.resendVerificationEmail).toHaveBeenCalledOnce();
  });
});
