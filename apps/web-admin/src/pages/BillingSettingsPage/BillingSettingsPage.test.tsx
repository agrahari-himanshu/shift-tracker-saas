import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { BillingSettingsPage } from './BillingSettingsPage';
import { useRequireRole } from '../../hooks/useRequireRole';

vi.mock('../../hooks/useRequireRole');
vi.mock('../../views/BillingSettingsView', () => ({
  BillingSettingsView: () => <div>Billing settings view</div>,
}));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, isEmailVerified: true, memberships: [], resendVerificationEmail: vi.fn(), logout: vi.fn() }),
}));
vi.mock('../../hooks/useDunningStatus', () => ({
  useDunningStatus: () => ({ dunningStatus: null }),
}));

const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/billing']}>
        <Routes>
          <Route path="/billing" element={<BillingSettingsPage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

/**
 * Route-guard smoke test only (frontend TDD §8 Pages layer) — BILLING_FDD §10's
 * OWNER-only visibility rule. `useRequireRole` itself already covers the redirect
 * mechanics; this only confirms BillingSettingsPage wires the guard and doesn't render
 * the view for a non-OWNER (e.g. MANAGER) membership.
 */
describe('BillingSettingsPage', () => {
  it('renders the Billing settings view when the OWNER guard allows access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: true });
    const { getByText } = renderPage();
    expect(getByText('Billing settings view')).toBeInTheDocument();
  });

  it('renders nothing (blocked) when the guard denies access, e.g. a MANAGER membership', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: false });
    const { queryByText } = renderPage();
    expect(queryByText('Billing settings view')).not.toBeInTheDocument();
  });
});
