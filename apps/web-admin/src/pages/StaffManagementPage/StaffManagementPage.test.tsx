import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { StaffManagementPage } from './StaffManagementPage';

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

vi.mock('../../services/staffService', () => ({
  staffService: {
    listStaff: vi.fn().mockResolvedValue([]),
    createStaff: vi.fn(),
    updateStaff: vi.fn(),
    deleteStaff: vi.fn(),
  },
}));

vi.mock('../../services/timeLogService', () => ({
  timeLogService: {
    listTimeLogs: vi.fn().mockResolvedValue([]),
    correctTimeLog: vi.fn(),
  },
}));

vi.mock('../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/apiClient')>();
  return {
    ...actual,
    wsClient: {
      on: vi.fn(),
      off: vi.fn(),
      joinRestaurant: vi.fn().mockResolvedValue(undefined),
      leaveRestaurant: vi.fn(),
    },
  };
});

const renderPage = (role: 'OWNER' | 'MANAGER' | null) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/restaurants/r1/staff']}>
        <AuthProvider
          initialUser={{
            id: 'u1',
            email: 'a@b.com',
            emailVerifiedAt: new Date('2026-01-01'),
            isPlatformAdmin: false,
            createdAt: new Date('2026-01-01'),
          }}
          initialMemberships={role ? [{ id: 'm1', companyId: 'c1', companyName: 'Test Company', role }] : []}
        >
          <Routes>
            <Route path="/restaurants/:restaurantId/staff" element={<StaffManagementPage />} />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('StaffManagementPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the staff view when the user is an OWNER', async () => {
    renderPage('OWNER');
    expect(await screen.findByText('Staff')).toBeInTheDocument();
  });

  it('renders the staff view when the user is a MANAGER', async () => {
    renderPage('MANAGER');
    expect(await screen.findByText('Staff')).toBeInTheDocument();
  });

  it('redirects to /login when the user has neither role (route guard)', () => {
    renderPage(null);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
