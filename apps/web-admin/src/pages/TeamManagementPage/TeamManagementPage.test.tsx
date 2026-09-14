import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { TeamManagementPage } from './TeamManagementPage';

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

vi.mock('../../services/teamService', () => ({
  teamService: {
    listMembers: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 }),
    invite: vi.fn(),
    revokeMember: vi.fn(),
  },
}));

const renderPage = (role: 'OWNER' | null) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/companies/c1/team']}>
        <AuthProvider
          initialUser={{ id: 'u1', email: 'a@b.com', emailVerifiedAt: new Date('2026-01-01'), isPlatformAdmin: false, createdAt: new Date('2026-01-01') }}
          initialMemberships={role ? [{ id: 'm1', companyId: 'c1', companyName: 'Test Company', role }] : []}
        >
          <Routes>
            <Route path="/companies/:companyId/team" element={<TeamManagementPage />} />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('TeamManagementPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the team view when the user is an OWNER', async () => {
    renderPage('OWNER');
    expect(await screen.findByRole('heading', { name: 'Team' })).toBeInTheDocument();
  });

  it('redirects to /login when the user is not an OWNER (route guard)', () => {
    renderPage(null);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
