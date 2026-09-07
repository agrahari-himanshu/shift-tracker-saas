import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { SignupView } from './SignupView';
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
      <AuthProvider>
        <SignupView onSuccess={onSuccess} />
      </AuthProvider>
    </ThemeProvider>,
  );

describe('SignupView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders email, password, and company name fields', () => {
    renderView();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/company name/i)).toBeInTheDocument();
  });

  it('shows validation errors for an invalid submission', async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole('button', { name: /sign up/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
  });

  it('calls onSuccess after a successful signup', async () => {
    const user = userEvent.setup();
    (authService.signup as ReturnType<typeof vi.fn>).mockResolvedValue({
      accessToken: 'jwt',
      user: { id: 'u1', email: 'owner@acme.com', emailVerifiedAt: null, isPlatformAdmin: false, createdAt: '2026-01-01' },
      memberships: [{ id: 'm1', companyId: 'c1', role: 'OWNER' }],
    });
    const onSuccess = vi.fn();
    renderView(onSuccess);

    await user.type(screen.getByLabelText(/email/i), 'owner@acme.com');
    await user.type(screen.getByLabelText(/password/i), 'longenough1');
    await user.type(screen.getByLabelText(/company name/i), 'Acme Co');
    await user.click(screen.getByRole('button', { name: /sign up/i }));

    expect(await screen.findByRole('button', { name: /sign up/i })).toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it('shows an inline error on signup failure (e.g. duplicate email)', async () => {
    const user = userEvent.setup();
    (authService.signup as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('HTTP 409: Conflict'));
    renderView();

    await user.type(screen.getByLabelText(/email/i), 'owner@acme.com');
    await user.type(screen.getByLabelText(/password/i), 'longenough1');
    await user.type(screen.getByLabelText(/company name/i), 'Acme Co');
    await user.click(screen.getByRole('button', { name: /sign up/i }));

    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
  });
});
