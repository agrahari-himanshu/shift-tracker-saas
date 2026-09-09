import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PayrollPolicySettingsPage } from './PayrollPolicySettingsPage';
import { useRequireRole } from '../../hooks/useRequireRole';

vi.mock('../../hooks/useRequireRole');
vi.mock('../../views/PayrollPolicySettingsView', () => ({
  PayrollPolicySettingsView: () => <div>Payroll policy view</div>,
}));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, isEmailVerified: true, memberships: [], resendVerificationEmail: vi.fn(), logout: vi.fn() }),
}));

const renderPage = (companyId = 'company-1') =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[`/companies/${companyId}/payroll-policy`]}>
        <Routes>
          <Route path="/companies/:companyId/payroll-policy" element={<PayrollPolicySettingsPage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('PayrollPolicySettingsPage', () => {
  it('renders the view when OWNER guard allows access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: true });
    const { getByText } = renderPage();
    expect(getByText('Payroll policy view')).toBeInTheDocument();
  });

  it('renders nothing when the guard denies access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: false });
    const { queryByText } = renderPage();
    expect(queryByText('Payroll policy view')).not.toBeInTheDocument();
  });
});
