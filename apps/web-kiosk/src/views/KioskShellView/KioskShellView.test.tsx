import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { DeviceProvider } from '../../contexts/DeviceContext';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { KioskShellView } from './KioskShellView';
import { deviceTokenStore } from '../../services/deviceTokenStore';

vi.mock('../../services/deviceService', () => ({
  deviceService: { redeem: vi.fn() },
}));
vi.mock('../../services/timelogsService', () => ({
  timelogsService: { clockIn: vi.fn(), clockOut: vi.fn(), breakStart: vi.fn(), breakEnd: vi.fn() },
}));
vi.mock('../../services/staffIdentityService', async () => {
  const actual = await vi.importActual<typeof import('../../services/staffIdentityService')>(
    '../../services/staffIdentityService',
  );
  return { ...actual, staffIdentityService: { identifyByPin: vi.fn() } };
});

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <DeviceProvider>
        <TimeLogProvider>
          <KioskShellView />
        </TimeLogProvider>
      </DeviceProvider>
    </ThemeProvider>,
  );

describe('KioskShellView', () => {
  beforeEach(() => deviceTokenStore.clear());

  it('shows the enrollment flow when no device is enrolled', () => {
    renderView();
    expect(screen.getByLabelText(/enrollment code/i)).toBeInTheDocument();
  });

  it('shows the punch (PIN-entry) screen when a device is already enrolled', () => {
    deviceTokenStore.set({ deviceId: 'd1', restaurantId: 'r1', deviceToken: 'jwt-abc' });
    renderView();
    expect(screen.getByText(/staff time clock/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/enrollment code/i)).not.toBeInTheDocument();
  });
});
