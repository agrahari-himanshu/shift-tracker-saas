import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { DashboardView } from './DashboardView';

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

const renderView = (
  memberships: Array<{ id: string; companyId: string; companyName: string; role: 'OWNER' | 'MANAGER' }> = [
    { id: 'm1', companyId: 'c1', companyName: 'Acme Co', role: 'OWNER' },
  ],
) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider
          initialUser={{
            id: 'u1',
            email: 'owner@acme.com',
            emailVerifiedAt: new Date('2026-01-01'),
            isPlatformAdmin: false,
            createdAt: new Date('2026-01-01'),
          }}
          initialMemberships={memberships}
        >
          <Routes>
            <Route index element={<DashboardView />} />
            <Route path="/companies/:companyId/team" element={<div>Team page</div>} />
            <Route path="/companies/:companyId/restaurants" element={<div>Restaurants page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('DashboardView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a welcome message with the logged-in user email', () => {
    renderView();
    expect(screen.getByText(/owner@acme\.com/)).toBeInTheDocument();
  });

  it('renders nav cards for Team and Restaurant Management', () => {
    renderView();
    expect(screen.getByRole('button', { name: /team/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /restaurant/i })).toBeInTheDocument();
  });

  it('navigates to the company-scoped Team route when the Team card is clicked', async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole('button', { name: /team/i }));
    expect(await screen.findByText('Team page')).toBeInTheDocument();
  });

  it('navigates to the company-scoped Restaurants route when the Restaurants card is clicked', async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole('button', { name: /restaurant/i }));
    expect(await screen.findByText('Restaurants page')).toBeInTheDocument();
  });

  it('does not render nav cards when there is no membership/companyId yet', () => {
    renderView([]);
    expect(screen.queryByRole('button', { name: /team/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /restaurant/i })).not.toBeInTheDocument();
  });
});
