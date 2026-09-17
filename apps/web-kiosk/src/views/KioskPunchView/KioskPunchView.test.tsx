import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ApiError } from '@shift-tracker/api-client';
import { DeviceProvider } from '../../contexts/DeviceContext';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { KioskPunchView } from './KioskPunchView';
import { timelogsService } from '../../services/timelogsService';
import { staffIdentityService, StaffIdentityUnavailableError } from '../../services/staffIdentityService';
import { deviceTokenStore } from '../../services/deviceTokenStore';

vi.mock('../../services/timelogsService', () => ({
  timelogsService: {
    clockIn: vi.fn(),
    clockOut: vi.fn(),
    breakStart: vi.fn(),
    breakEnd: vi.fn(),
    getCurrentStatus: vi.fn(),
  },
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
          <KioskPunchView />
        </TimeLogProvider>
      </DeviceProvider>
    </ThemeProvider>,
  );

const timeLog = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'tl1',
  restaurantId: 'r1',
  companyId: 'c1',
  staffId: 's1',
  clockInAt: '2026-09-08T12:00:00.000Z',
  clockOutAt: null,
  breakStartAt: null,
  breakEndAt: null,
  breakMinutes: null,
  paidMinutes: null,
  adjustmentPolicySnapshot: null,
  deviceId: 'd1',
  abandonedAlertSentAt: null,
  autoClosedAt: null,
  createdAt: '2026-09-08T12:00:00.000Z',
  updatedAt: '2026-09-08T12:00:00.000Z',
  ...overrides,
});

const typePin = async (user: ReturnType<typeof userEvent.setup>, pin: string) => {
  for (const digit of pin) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
};

describe('KioskPunchView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deviceTokenStore.clear();
  });

  it('shows the PIN-entry screen when no staff is identified yet', () => {
    renderView();
    expect(screen.getByText(/staff time clock/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your assigned 4-digit pin/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enter 4-digit code/i })).toBeDisabled();
  });

  it('shows the location chip once the device enrollment record has a restaurant name', () => {
    deviceTokenStore.set({ deviceId: 'd1', restaurantId: 'r1', restaurantName: 'Marina Grill', deviceToken: 'jwt' });
    renderView();
    expect(screen.getByText('Marina Grill')).toBeInTheDocument();
  });

  it('shows the unavailable message when identification fails at the network/transport level', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockRejectedValue(
      new StaffIdentityUnavailableError(),
    );
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');

    expect(await screen.findByText(/unavailable/i)).toBeInTheDocument();
  });

  it('moves to the punch screen once a single staff match is identified', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 's1', name: 'Jordan Lee' }]);
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');

    expect(await screen.findByText('Jordan Lee')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /clock in/i })).toBeInTheDocument();
  });

  it('clocks in and shows the active-shift panel', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 's1', name: 'Jordan Lee' }]);
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(timeLog());
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');
    await screen.findByText('Jordan Lee');

    await typePin(user, '1234');
    await user.click(screen.getByRole('button', { name: /clock in/i }));

    expect(await screen.findByText(/clocked in/i)).toBeInTheDocument();
    expect(timelogsService.clockIn).toHaveBeenCalledWith('s1', '1234');
  });

  it('shows "Start Break" only while clocked in, and starting a break flips the action to "End Break"', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 's1', name: 'Jordan Lee' }]);
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(timeLog());
    (timelogsService.breakStart as ReturnType<typeof vi.fn>).mockResolvedValue(
      timeLog({ breakStartAt: '2026-09-08T13:00:00.000Z' }),
    );
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');
    await screen.findByText('Jordan Lee');
    await typePin(user, '1234');
    await user.click(screen.getByRole('button', { name: /clock in/i }));
    await screen.findByRole('button', { name: /clock out/i });

    await typePin(user, '1234');
    await user.click(screen.getByRole('button', { name: /start break/i }));

    expect(await screen.findByRole('button', { name: /end break/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start break/i })).not.toBeInTheDocument();
  });

  it('renders the staff-picker instead of the punch screen when the PIN matches multiple staff (TDD §17a)', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 's1', name: 'Jordan Lee' },
      { id: 's2', name: 'Alex Kim' },
    ]);
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');

    expect(await screen.findByText(/multiple staff share that pin/i)).toBeInTheDocument();
    expect(screen.queryByText(/staff time clock/i)).not.toBeInTheDocument();
  });

  it('disables the punch action and shows "status unknown" when a 409 resync itself fails', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 's1', name: 'Jordan Lee' }]);
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This staff member already has an open shift.', 409, 'ALREADY_CLOCKED_IN'),
    );
    (timelogsService.getCurrentStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network down'));
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');
    await screen.findByText('Jordan Lee');
    await typePin(user, '1234');
    await user.click(screen.getByRole('button', { name: /clock in/i }));

    expect(await screen.findByText(/status unknown/i)).toBeInTheDocument();
    await typePin(user, '1234');
    expect(screen.getByRole('button', { name: /clock in/i })).toBeDisabled();
  });

  it('"Not you?" resets back to the PIN-entry screen', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 's1', name: 'Jordan Lee' }]);
    const user = userEvent.setup();
    renderView();

    await typePin(user, '1234');
    await screen.findByText('Jordan Lee');

    await user.click(screen.getByRole('button', { name: /not you/i }));

    expect(await screen.findByText(/staff time clock/i)).toBeInTheDocument();
  });
});
