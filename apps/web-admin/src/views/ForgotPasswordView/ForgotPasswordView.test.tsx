import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { ForgotPasswordView } from './ForgotPasswordView';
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

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <AuthProvider>
        <ForgotPasswordView />
      </AuthProvider>
    </ThemeProvider>,
  );

describe('ForgotPasswordView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the same confirmation regardless of whether the email exists (no enumeration, TDD §2.1)', async () => {
    const user = userEvent.setup();
    (authService.forgotPassword as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();

    await user.type(screen.getByLabelText(/email/i), 'anyone@acme.com');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(await screen.findByText(/if that email exists/i)).toBeInTheDocument();
  });
});
