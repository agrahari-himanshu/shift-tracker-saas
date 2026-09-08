import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import type { DeviceResponseDto } from '@shift-tracker/types';
import { DeviceCard } from './DeviceCard';

const device: DeviceResponseDto = {
  id: 'd1234567',
  companyId: 'c1',
  restaurantId: 'r1',
  revokedAt: null,
  lastSeenAt: '2026-09-08T09:00:00.000Z' as unknown as Date,
  createdAt: '2026-09-01T00:00:00.000Z' as unknown as Date,
  updatedAt: '2026-09-01T00:00:00.000Z' as unknown as Date,
};

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('DeviceCard', () => {
  it('renders a device identifier, enrollment date, and last-seen time', () => {
    renderWithTheme(<DeviceCard device={device} onRevoke={vi.fn()} />);
    expect(screen.getByText(/d1234567/)).toBeInTheDocument();
    expect(screen.getByText(/2026-09-01/)).toBeInTheDocument();
    expect(screen.getByText(/2026-09-08/)).toBeInTheDocument();
  });

  it('shows "Never" when lastSeenAt is absent', () => {
    renderWithTheme(<DeviceCard device={{ ...device, lastSeenAt: null }} onRevoke={vi.fn()} />);
    expect(screen.getByText(/Last seen Never/)).toBeInTheDocument();
  });

  it('calls onRevoke with the device id when the revoke action is clicked', async () => {
    const user = userEvent.setup();
    const onRevoke = vi.fn();
    renderWithTheme(<DeviceCard device={device} onRevoke={onRevoke} />);
    await user.click(screen.getByRole('button', { name: /revoke/i }));
    expect(onRevoke).toHaveBeenCalledWith('d1234567');
  });

  it('renders a "Revoked" status badge and hides the revoke action for a revoked device', () => {
    renderWithTheme(
      <DeviceCard device={{ ...device, revokedAt: '2026-09-08T10:00:00.000Z' as unknown as Date }} onRevoke={vi.fn()} />,
    );
    expect(screen.getByText('Revoked')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /revoke/i })).not.toBeInTheDocument();
  });
});
