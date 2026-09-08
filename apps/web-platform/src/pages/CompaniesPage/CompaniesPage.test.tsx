import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { CompaniesPage } from './CompaniesPage';

vi.mock('../../services/companyAdminService', () => ({
  companyAdminService: {
    list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 0, pageSize: 20 }),
    suspend: vi.fn(),
    reinstate: vi.fn(),
  },
}));

const renderPage = (isPlatformAdmin: boolean) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider
          initialUser={{ id: 'u1', email: 'a@b.com', emailVerifiedAt: new Date('2026-01-01'), isPlatformAdmin, createdAt: new Date('2026-01-01') }}
        >
          <Routes>
            <Route path="/" element={<CompaniesPage />} />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('CompaniesPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the companies view for a platform admin', async () => {
    renderPage(true);
    expect(await screen.findByRole('heading', { name: 'Companies' })).toBeInTheDocument();
  });

  it('redirects to /login for a non-platform-admin (route guard)', () => {
    renderPage(false);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
