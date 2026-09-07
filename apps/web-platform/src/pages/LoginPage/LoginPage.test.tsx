import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { LoginPage } from './LoginPage';

vi.mock('../../services/authService', () => ({
  authService: { login: vi.fn() },
}));

describe('LoginPage', () => {
  it('renders the platform admin login form', () => {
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
