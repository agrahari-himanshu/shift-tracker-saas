import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { LoginView } from './LoginView';
import { authService } from '../../services/authService';

vi.mock('../../services/authService', () => ({
  authService: { login: vi.fn() },
}));

const renderView = (onSuccess = vi.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <AuthProvider>
        <LoginView onSuccess={onSuccess} />
      </AuthProvider>
    </ThemeProvider>,
  );

describe('LoginView (web-platform)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders email and password fields', () => {
    renderView();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  it('posts to the same /auth/login as web-admin and calls onSuccess', async () => {
    const user = userEvent.setup();
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue({
      accessToken: 'jwt',
      user: { id: 'p1', email: 'admin@platform.com', emailVerifiedAt: '2026-01-01', isPlatformAdmin: true, createdAt: '2026-01-01' },
      memberships: [],
    });
    const onSuccess = vi.fn();
    renderView(onSuccess);

    await user.type(screen.getByLabelText(/email/i), 'admin@platform.com');
    await user.type(screen.getByLabelText(/password/i), 'whatever');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(authService.login).toHaveBeenCalledWith({ email: 'admin@platform.com', password: 'whatever' });
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it('shows a generic inline error on failure — a non-admin JWT is rejected by the route guard, not this view', async () => {
    const user = userEvent.setup();
    (authService.login as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('HTTP 401: Unauthorized'));
    renderView();

    await user.type(screen.getByLabelText(/email/i), 'admin@platform.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText(/incorrect email or password/i)).toBeInTheDocument();
  });
});
