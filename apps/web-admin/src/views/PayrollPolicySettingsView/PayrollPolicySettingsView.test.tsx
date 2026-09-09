import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PayrollPolicySettingsView } from './PayrollPolicySettingsView';
import { usePayrollPolicy } from '../../hooks/usePayrollPolicy';
import { useRestaurantManagement } from '../../hooks/useRestaurantManagement';

vi.mock('../../hooks/usePayrollPolicy');
vi.mock('../../hooks/useRestaurantManagement');

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const policy = {
  id: 'policy-1',
  scope: 'COMPANY' as const,
  companyId: 'company-1',
  restaurantId: null,
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

describe('PayrollPolicySettingsView', () => {
  it('defaults to Company scope and does not show a restaurant picker', () => {
    vi.mocked(usePayrollPolicy).mockReturnValue({ policy, isLoading: false, save: vi.fn(), refetch: vi.fn() } as never);
    vi.mocked(useRestaurantManagement).mockReturnValue({
      restaurantList: [{ id: 'rest-1', name: 'Main St' }],
      isLoading: false,
      createRestaurant: vi.fn(),
      updateRestaurant: vi.fn(),
      deleteRestaurant: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<PayrollPolicySettingsView companyId="company-1" />);
    expect(screen.getByRole('button', { name: 'Company' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText('Restaurant')).not.toBeInTheDocument();
  });

  it('shows a restaurant picker after switching to Restaurant scope', async () => {
    const user = userEvent.setup();
    vi.mocked(usePayrollPolicy).mockReturnValue({ policy, isLoading: false, save: vi.fn(), refetch: vi.fn() } as never);
    vi.mocked(useRestaurantManagement).mockReturnValue({
      restaurantList: [{ id: 'rest-1', name: 'Main St' }],
      isLoading: false,
      createRestaurant: vi.fn(),
      updateRestaurant: vi.fn(),
      deleteRestaurant: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<PayrollPolicySettingsView companyId="company-1" />);
    await user.click(screen.getByRole('button', { name: 'Restaurant' }));
    expect(screen.getByLabelText('Restaurant')).toBeInTheDocument();
  });

  it('calls save with the form values when the form submits', async () => {
    const user = userEvent.setup();
    const handleSave = vi.fn();
    vi.mocked(usePayrollPolicy).mockReturnValue({ policy, isLoading: false, save: handleSave, refetch: vi.fn() } as never);
    vi.mocked(useRestaurantManagement).mockReturnValue({
      restaurantList: [],
      isLoading: false,
      createRestaurant: vi.fn(),
      updateRestaurant: vi.fn(),
      deleteRestaurant: vi.fn(),
      refetch: vi.fn(),
    } as never);

    renderWithTheme(<PayrollPolicySettingsView companyId="company-1" />);
    await user.click(screen.getByText('Save policy'));
    expect(handleSave).toHaveBeenCalled();
  });
});
