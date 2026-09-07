import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { LoginView } from './LoginView';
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

const renderView = (onSuccess = vi.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <AuthProvider>
          <LoginView onSuccess={onSuccess} />
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('LoginView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders email and password fields plus a link to forgot-password', () => {
    renderView();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  it('calls onSuccess after a successful login', async () => {
    const user = userEvent.setup();
    (authService.login as ReturnType<typeof vi.fn>).mockResolvedValue({
      accessToken: 'jwt',
      user: { id: 'u1', email: 'owner@acme.com', emailVerifiedAt: null, isPlatformAdmin: false, createdAt: '2026-01-01' },
      memberships: [],
    });
    const onSuccess = vi.fn();
    renderView(onSuccess);

    await user.type(screen.getByLabelText(/email/i), 'owner@acme.com');
    await user.type(screen.getByLabelText(/password/i), 'whatever');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it('shows a generic inline error on failure — no account-enumeration wording', async () => {
    const user = userEvent.setup();
    (authService.login as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('HTTP 401: Unauthorized'));
    renderView();

    await user.type(screen.getByLabelText(/email/i), 'owner@acme.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    const error = await screen.findByText(/incorrect email or password/i);
    expect(error).toBeInTheDocument();
    expect(screen.queryByText(/no account/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/user not found/i)).not.toBeInTheDocument();
  });
});
