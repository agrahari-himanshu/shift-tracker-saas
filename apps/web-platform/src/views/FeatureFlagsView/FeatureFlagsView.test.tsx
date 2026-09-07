import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { FeatureFlagProvider } from '../../contexts/FeatureFlagContext';
import { FeatureFlagsView } from './FeatureFlagsView';
import { featureFlagAdminService } from '../../services/featureFlagAdminService';

vi.mock('../../services/featureFlagAdminService', () => ({
  featureFlagAdminService: {
    list: vi.fn(),
    update: vi.fn(),
  },
}));

const flags = [
  { key: 'AI_SCHEDULING' as const, description: 'AI scheduling', defaultEnabled: false, override: null, effective: false },
  { key: 'DEVICE_AUTH_TOKENS' as const, description: 'Device auth', defaultEnabled: false, override: true, effective: true },
];

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <FeatureFlagProvider>
        <FeatureFlagsView companyId="c1" />
      </FeatureFlagProvider>
    </ThemeProvider>,
  );

describe('FeatureFlagsView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a row per catalog flag with its effective state', async () => {
    (featureFlagAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue(flags);
    renderView();
    expect(await screen.findByText('AI_SCHEDULING')).toBeInTheDocument();
    expect(screen.getByText('DEVICE_AUTH_TOKENS')).toBeInTheDocument();
  });

  it('toggling a switch calls setOverride via the composed hook', async () => {
    const user = userEvent.setup();
    (featureFlagAdminService.list as ReturnType<typeof vi.fn>).mockResolvedValue(flags);
    (featureFlagAdminService.update as ReturnType<typeof vi.fn>).mockResolvedValue({});
    renderView();
    await screen.findByText('AI_SCHEDULING');

    const switches = screen.getAllByRole('checkbox');
    await user.click(switches[0]);

    await waitFor(() =>
      expect(featureFlagAdminService.update).toHaveBeenCalledWith('c1', 'AI_SCHEDULING', { enabled: true }),
    );
  });
});
