import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { StaffPickerView } from './StaffPickerView';
import { staffIdentityService } from '../../services/staffIdentityService';
import { useTimeTracking } from '../../hooks/useTimeTracking';

vi.mock('../../services/timelogsService', () => ({
  timelogsService: { clockIn: vi.fn(), clockOut: vi.fn(), breakStart: vi.fn(), breakEnd: vi.fn() },
}));
vi.mock('../../services/staffIdentityService', async () => {
  const actual = await vi.importActual<typeof import('../../services/staffIdentityService')>(
    '../../services/staffIdentityService',
  );
  return { ...actual, staffIdentityService: { identifyByPin: vi.fn() } };
});

// Drives identification through the real hook/context so this View is exercised the same way
// KioskPunchView drives it — a small harness component, not a mocked hook return value.
function Harness() {
  const { identify } = useTimeTracking();
  return (
    <>
      <button onClick={() => identify('1234')}>seed-matches</button>
      <StaffPickerView />
    </>
  );
}

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <TimeLogProvider>
        <Harness />
      </TimeLogProvider>
    </ThemeProvider>,
  );

describe('StaffPickerView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a tile per matching staff member and resolves selection into the active staff', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 's1', name: 'Jordan Lee' },
      { id: 's2', name: 'Alex Kim' },
    ]);
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByText('seed-matches'));
    expect(await screen.findByRole('button', { name: /jordan lee/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /alex kim/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /alex kim/i }));

    // Once resolved, staffMatches is cleared and the picker has nothing left to render.
    expect(screen.queryByRole('button', { name: /alex kim/i })).not.toBeInTheDocument();
  });
});
