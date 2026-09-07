import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { ForgotPasswordPage } from './ForgotPasswordPage';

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

describe('ForgotPasswordPage', () => {
  it('renders the forgot-password form', () => {
    render(
      <ThemeProvider theme={theme}>
        <AuthProvider>
          <ForgotPasswordPage />
        </AuthProvider>
      </ThemeProvider>,
    );
    expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument();
  });
});
