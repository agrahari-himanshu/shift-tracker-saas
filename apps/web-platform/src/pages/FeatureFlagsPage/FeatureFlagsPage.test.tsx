import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { AuthProvider } from '../../contexts/AuthContext';
import { FeatureFlagsPage } from './FeatureFlagsPage';

vi.mock('../../services/featureFlagAdminService', () => ({
  featureFlagAdminService: {
    list: vi.fn().mockResolvedValue([]),
    update: vi.fn(),
  },
}));

const renderPage = (isPlatformAdmin: boolean) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/companies/c1/feature-flags']}>
        <AuthProvider
          initialUser={{ id: 'u1', email: 'a@b.com', emailVerifiedAt: new Date('2026-01-01'), isPlatformAdmin, createdAt: new Date('2026-01-01') }}
        >
          <Routes>
            <Route path="/companies/:companyId/feature-flags" element={<FeatureFlagsPage />} />
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('FeatureFlagsPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the feature-flags view for a platform admin', async () => {
    renderPage(true);
    expect(await screen.findByText('Feature flags')).toBeInTheDocument();
  });

  it('redirects to /login for a non-platform-admin (route guard)', () => {
    renderPage(false);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});
