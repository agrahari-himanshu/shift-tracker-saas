import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { DeviceManagementPage } from './DeviceManagementPage';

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

vi.mock('../../services/deviceService', () => ({
  deviceService: {
    listDevices: vi.fn().mockResolvedValue([]),
    generateEnrollmentCode: vi.fn(),
    revokeDevice: vi.fn(),
  },
}));

const renderPage = (role: 'OWNER' | 'MANAGER' | null) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/restaurants/r1/devices']}>
        <AuthProvider
          initialUser={{ id: 'u1', email: 'a@b.com', emailVerifiedAt: new Date('2026-01-01'), isPlatformAdmin: false, createdAt: new Date('2026-01-01') }}
          initialMemberships={role ? [{ id: 'm1', companyId: 'c1', companyName: 'Test Company', role }] : []}
        >
          <Routes>
            <Route path="/restaurants/:restaurantId/devices" element={<DeviceManagementPage />} />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('DeviceManagementPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the device view when the user is an OWNER', async () => {
    renderPage('OWNER');
    expect(await screen.findByText('Devices')).toBeInTheDocument();
  });

  it('renders the device view when the user is a MANAGER', async () => {
    renderPage('MANAGER');
    expect(await screen.findByText('Devices')).toBeInTheDocument();
  });

  it('redirects to /login when the user has neither role (route guard)', () => {
    renderPage(null);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
