import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { RestaurantManagementPage } from './RestaurantManagementPage';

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

vi.mock('../../services/restaurantService', () => ({
  restaurantService: {
    listRestaurants: vi.fn().mockResolvedValue([]),
    createRestaurant: vi.fn(),
    updateRestaurant: vi.fn(),
    deleteRestaurant: vi.fn(),
  },
}));

const renderPage = (role: 'OWNER' | 'MANAGER' | null) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/companies/c1/restaurants']}>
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
            <Route path="/companies/:companyId/restaurants" element={<RestaurantManagementPage />} />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('RestaurantManagementPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the restaurants view when the user is an OWNER', async () => {
    renderPage('OWNER');
    expect(await screen.findByRole('heading', { name: 'Restaurants' })).toBeInTheDocument();
  });

  it('redirects to /login when the user is a MANAGER (OWNER-only route guard)', () => {
    renderPage('MANAGER');
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('redirects to /login when the user has no membership', () => {
    renderPage(null);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
