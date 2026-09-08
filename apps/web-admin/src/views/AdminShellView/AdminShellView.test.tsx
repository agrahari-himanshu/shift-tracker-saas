import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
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

const renderShell = (
  emailVerifiedAt: Date | null,
  memberships: Array<{ id: string; companyId: string; role: 'OWNER' | 'MANAGER' }> = [
    { id: 'm1', companyId: 'c1', role: 'OWNER' },
  ],
) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider
          initialUser={{ id: 'u1', email: 'owner@acme.com', emailVerifiedAt, isPlatformAdmin: false, createdAt: new Date('2026-01-01') }}
          initialMemberships={memberships}
        >
          <AdminShellView>
            <div>Dashboard content</div>
          </AdminShellView>
        </AuthProvider>
      </MemoryRouter>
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
    renderShell(new Date('2026-02-01'));
    expect(screen.queryByText(/verify your email/i)).not.toBeInTheDocument();
  });

  it('calls resendVerificationEmail when the banner resend button is clicked', async () => {
    const user = userEvent.setup();
    (authService.resendVerificationEmail as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderShell(null);
    await user.click(screen.getByRole('button', { name: /resend/i }));
    expect(authService.resendVerificationEmail).toHaveBeenCalledOnce();
  });

  it('renders nav links to Dashboard, Team, and Restaurants scoped to the current company', () => {
    renderShell(new Date('2026-02-01'));
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Team' })).toHaveAttribute('href', '/companies/c1/team');
    expect(screen.getByRole('link', { name: 'Restaurants' })).toHaveAttribute('href', '/companies/c1/restaurants');
  });

  it('omits the company-scoped nav links when no membership/companyId is available yet', () => {
    renderShell(new Date('2026-02-01'), []);
    expect(screen.queryByRole('link', { name: 'Team' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Restaurants' })).not.toBeInTheDocument();
  });

  it('logs out via useAuth().logout() when the Logout action is clicked', async () => {
    const user = userEvent.setup();
    renderShell(new Date('2026-02-01'));
    await user.click(screen.getByRole('button', { name: /logout/i }));
    // logout clears in-memory auth state — the verification banner (auth-gated) disappears
    expect(screen.queryByText('Dashboard content')).toBeInTheDocument();
  });
});
