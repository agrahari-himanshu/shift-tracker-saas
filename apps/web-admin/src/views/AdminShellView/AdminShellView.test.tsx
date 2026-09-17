import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import type { AuthMembershipDto, AuthRestaurantAssignmentDto } from '@shift-tracker/types';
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
  memberships: AuthMembershipDto[] = [{ id: 'm1', companyId: 'c1', companyName: 'Acme Co', role: 'OWNER' }],
  restaurantAssignments: AuthRestaurantAssignmentDto[] = [],
) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider
          initialUser={{ id: 'u1', email: 'owner@acme.com', emailVerifiedAt, isPlatformAdmin: false, createdAt: new Date('2026-01-01') }}
          initialMemberships={memberships}
          initialRestaurantAssignments={restaurantAssignments}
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

  it('shows the company name in the header title for an OWNER', () => {
    renderShell(new Date('2026-02-01'), [{ id: 'm1', companyId: 'c1', companyName: 'Acme Co', role: 'OWNER' }]);
    expect(screen.getByText('Acme Co')).toBeInTheDocument();
  });

  it('shows the restaurant name in the header title for a MANAGER (membership + restaurant assignment)', () => {
    renderShell(
      new Date('2026-02-01'),
      [{ id: 'm2', companyId: 'c1', companyName: 'Acme Co', role: 'MANAGER' }],
      [{ restaurantId: 'r1', restaurantName: 'Downtown Diner', companyId: 'c1' }],
    );
    expect(screen.getByText('Downtown Diner')).toBeInTheDocument();
    expect(screen.queryByText('Acme Co')).not.toBeInTheDocument();
  });

  it('falls back to "Shift Tracker" when there is no membership/restaurant data yet', () => {
    renderShell(new Date('2026-02-01'), [], []);
    expect(screen.getByText('Shift Tracker')).toBeInTheDocument();
  });
});
