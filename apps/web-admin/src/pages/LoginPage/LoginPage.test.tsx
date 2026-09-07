import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { LoginPage } from './LoginPage';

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

describe('LoginPage', () => {
  it('renders the login form', () => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
  });
});
