import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { ResetPasswordView } from './ResetPasswordView';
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
        <ResetPasswordView token="raw-token-123" onSuccess={onSuccess} />
      </AuthProvider>
    </ThemeProvider>,
  );

describe('ResetPasswordView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls resetPassword with the token from props and the entered new password', async () => {
    const user = userEvent.setup();
    (authService.resetPassword as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const onSuccess = vi.fn();
    renderView(onSuccess);

    await user.type(screen.getByLabelText(/new password/i), 'longenough1');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(authService.resetPassword).toHaveBeenCalledWith({ token: 'raw-token-123', newPassword: 'longenough1' });
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it('shows an inline error for an expired/consumed token', async () => {
    const user = userEvent.setup();
    (authService.resetPassword as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('HTTP 400: Bad Request'));
    renderView();

    await user.type(screen.getByLabelText(/new password/i), 'longenough1');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(await screen.findByText(/expired or already used/i)).toBeInTheDocument();
  });
});
