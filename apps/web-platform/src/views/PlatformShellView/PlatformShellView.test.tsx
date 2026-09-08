import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { PlatformShellView } from './PlatformShellView';

vi.mock('../../services/authService', () => ({
  authService: {
    login: vi.fn(),
  },
}));

const renderShell = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider
          initialUser={{
            id: 'u1',
            email: 'platform-admin@shift-tracker.com',
            emailVerifiedAt: new Date('2026-01-01'),
            isPlatformAdmin: true,
            createdAt: new Date('2026-01-01'),
          }}
        >
          <Routes>
            <Route
              path="/"
              element={
                <PlatformShellView>
                  <div>Companies content</div>
                </PlatformShellView>
              }
            />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('PlatformShellView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders children inside the shared AppShell', () => {
    renderShell();
    expect(screen.getByText('Companies content')).toBeInTheDocument();
  });

  it('renders a nav link to Companies', () => {
    renderShell();
    expect(screen.getByRole('link', { name: 'Companies' })).toHaveAttribute('href', '/');
  });

  it('logs out and redirects to /login when the Logout action is clicked', async () => {
    const user = userEvent.setup();
    renderShell();
    await user.click(screen.getByRole('button', { name: /logout/i }));
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
});
