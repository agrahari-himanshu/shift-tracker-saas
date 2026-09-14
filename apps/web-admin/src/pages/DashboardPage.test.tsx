import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../contexts/AuthContext';
import { DashboardPage } from './DashboardPage';

vi.mock('../services/authService', () => ({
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

describe('DashboardPage', () => {
  it('renders for any authenticated user (no route guard beyond auth)', () => {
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
            initialMemberships={[{ id: 'm1', companyId: 'c1', companyName: 'Acme Co', role: 'OWNER' }]}
          >
            <DashboardPage />
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});
