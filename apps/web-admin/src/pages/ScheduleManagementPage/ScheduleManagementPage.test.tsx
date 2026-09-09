import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ScheduleManagementPage } from './ScheduleManagementPage';
import { useRequireRole } from '../../hooks/useRequireRole';

vi.mock('../../hooks/useRequireRole');
vi.mock('../../views/ScheduleManagementView', () => ({
  ScheduleManagementView: () => <div>Schedule view</div>,
}));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, isEmailVerified: true, memberships: [], resendVerificationEmail: vi.fn(), logout: vi.fn() }),
}));

const renderPage = (restaurantId = 'rest-1') =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[`/restaurants/${restaurantId}/schedule`]}>
        <Routes>
          <Route path="/restaurants/:restaurantId/schedule" element={<ScheduleManagementPage />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe('ScheduleManagementPage', () => {
  it('renders the view when the role guard allows access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: true });
    const { getByText } = renderPage();
    expect(getByText('Schedule view')).toBeInTheDocument();
  });

  it('renders nothing when the role guard denies access', () => {
    vi.mocked(useRequireRole).mockReturnValue({ isAllowed: false });
    const { container } = renderPage();
    expect(container.querySelector('main, [role="main"]')).toBeNull();
  });
});
