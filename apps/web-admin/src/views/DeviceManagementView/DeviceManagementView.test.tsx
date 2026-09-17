import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme, ToastHost } from '@shift-tracker/ui';
import { DeviceManagementProvider } from '../../contexts/DeviceManagementContext';
import { DeviceManagementView } from './DeviceManagementView';
import { deviceService } from '../../services/deviceService';

vi.mock('../../services/deviceService', () => ({
  deviceService: {
    listDevices: vi.fn(),
    generateEnrollmentCode: vi.fn(),
    revokeDevice: vi.fn(),
  },
}));

const devices = [
  { id: 'd1', companyId: 'c1', restaurantId: 'r1', revokedAt: null, lastSeenAt: null, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'd2', companyId: 'c1', restaurantId: 'r1', revokedAt: null, lastSeenAt: null, createdAt: '2026-09-02T00:00:00.000Z' },
];

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <DeviceManagementProvider>
        <DeviceManagementView restaurantId="r1" />
      </DeviceManagementProvider>
      <ToastHost />
    </ThemeProvider>,
  );

describe('DeviceManagementView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a DeviceCard per fetched device', async () => {
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    renderView();
    expect(await screen.findByText(/Device d1/)).toBeInTheDocument();
    expect(screen.getByText(/Device d2/)).toBeInTheDocument();
  });

  it('generates and displays an enrollment code when "Generate Code" is clicked', async () => {
    const user = userEvent.setup();
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.generateEnrollmentCode as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: '482913',
      // Must be in the future relative to whenever this test actually runs — a
      // hardcoded past timestamp makes `useCountdown` report `isExpired: true`
      // on mount, which immediately fires `onExpire` and clears the code before
      // the assertion below can observe it (root cause of this test's flake).
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    renderView();
    await screen.findByText(/Device d1/);

    await user.click(screen.getByRole('button', { name: /generate code/i }));

    expect(await screen.findByText('482913')).toBeInTheDocument();
    expect(deviceService.generateEnrollmentCode).toHaveBeenCalledWith('r1');
  });

  it('shows a toast and resets the button when generateCode fails', async () => {
    const user = userEvent.setup();
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.generateEnrollmentCode as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('403'));
    renderView();
    await screen.findByText(/Device d1/);

    const generateButton = screen.getByRole('button', { name: /generate code/i });
    await user.click(generateButton);

    expect(await screen.findByText(/failed to generate/i)).toBeInTheDocument();
    await waitFor(() => expect(generateButton).not.toBeDisabled());
  });

  it('revoking a device opens a ConfirmDialog, then calls the service on confirm', async () => {
    const user = userEvent.setup();
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.revokeDevice as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();
    await screen.findByText(/Device d2/);

    const revokeButtons = screen.getAllByRole('button', { name: /revoke/i });
    await user.click(revokeButtons[1]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /revoke/i }));
    await waitFor(() => expect(deviceService.revokeDevice).toHaveBeenCalledWith('d2'));
  });

  it('shows a toast and keeps the ConfirmDialog open when revoke fails', async () => {
    const user = userEvent.setup();
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.revokeDevice as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network error'));
    renderView();
    await screen.findByText(/Device d2/);

    const revokeButtons = screen.getAllByRole('button', { name: /revoke/i });
    await user.click(revokeButtons[1]);
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: /revoke/i }));

    expect(await screen.findByText(/failed to revoke/i)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
