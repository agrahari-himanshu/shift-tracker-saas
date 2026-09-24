import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ReactNode } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import { TimeLogProvider } from '../../contexts/TimeLogContext';
import { useTimeTracking } from './useTimeTracking';
import { timelogsService } from '../../services/timelogsService';
import { staffIdentityService, StaffIdentityUnavailableError } from '../../services/staffIdentityService';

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
  return {
    ...actual,
    staffIdentityService: {
      identifyByPin: vi.fn(),
    },
  };
});

const wrapper = ({ children }: { children: ReactNode }) => <TimeLogProvider>{children}</TimeLogProvider>;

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

describe('useTimeTracking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts CLOCKED_OUT with no staff identified', () => {
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    expect(result.current.status).toBe('CLOCKED_OUT');
    expect(result.current.staffId).toBeNull();
  });

  it('identify() sets identificationBlocked when the identify call fails at the network/transport level', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockRejectedValue(
      new StaffIdentityUnavailableError(),
    );
    const { result } = renderHook(() => useTimeTracking(), { wrapper });

    await act(async () => {
      await result.current.identify('1234');
    });

    expect(result.current.identificationBlocked).toBe(true);
    expect(result.current.staffId).toBeNull();
  });

  it('identify() sets staffId directly when exactly one match is returned', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 's1', name: 'Jordan Lee' }]);
    const { result } = renderHook(() => useTimeTracking(), { wrapper });

    await act(async () => {
      await result.current.identify('1234');
    });

    expect(result.current.staffId).toBe('s1');
    expect(result.current.staffName).toBe('Jordan Lee');
    expect(result.current.staffMatches).toEqual([]);
  });

  it('identify() surfaces multiple matches as staffMatches (mandatory staff-picker per TDD §17a) without picking one', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 's1', name: 'Jordan Lee' },
      { id: 's2', name: 'Alex Kim' },
    ]);
    const { result } = renderHook(() => useTimeTracking(), { wrapper });

    await act(async () => {
      await result.current.identify('1234');
    });

    expect(result.current.staffId).toBeNull();
    expect(result.current.staffMatches).toHaveLength(2);
  });

  it('selectStaff() resolves a staff-picker match into the active staffId', async () => {
    (staffIdentityService.identifyByPin as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: 's1', name: 'Jordan Lee' },
      { id: 's2', name: 'Alex Kim' },
    ]);
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    await act(async () => {
      await result.current.identify('1234');
    });

    act(() => {
      result.current.selectStaff({ id: 's2', name: 'Alex Kim' });
    });

    expect(result.current.staffId).toBe('s2');
    expect(result.current.staffName).toBe('Alex Kim');
    expect(result.current.staffMatches).toEqual([]);
  });

  it('submitPunch() calls clockIn while CLOCKED_OUT and updates status from the response', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(timeLog());
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));

    await act(async () => {
      await result.current.submitPunch('1234');
    });

    expect(timelogsService.clockIn).toHaveBeenCalledWith('s1', '1234');
    expect(result.current.status).toBe('CLOCKED_IN');
    expect(result.current.currentTimeLog?.id).toBe('tl1');
  });

  it('submitPunch() calls clockOut while CLOCKED_IN and returns to CLOCKED_OUT', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(timeLog());
    (timelogsService.clockOut as ReturnType<typeof vi.fn>).mockResolvedValue(
      timeLog({ clockOutAt: '2026-09-08T16:00:00.000Z', paidMinutes: 240 }),
    );
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));
    await act(async () => {
      await result.current.submitPunch('1234');
    });

    await act(async () => {
      await result.current.submitPunch('1234');
    });

    expect(timelogsService.clockOut).toHaveBeenCalledWith('s1', '1234');
    expect(result.current.status).toBe('CLOCKED_OUT');
  });

  it('submitPunch() calls breakEnd while ON_BREAK', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(
      timeLog({ breakStartAt: '2026-09-08T13:00:00.000Z' }),
    );
    (timelogsService.breakEnd as ReturnType<typeof vi.fn>).mockResolvedValue(
      timeLog({ breakStartAt: '2026-09-08T13:00:00.000Z', breakEndAt: '2026-09-08T13:15:00.000Z' }),
    );
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));
    await act(async () => {
      await result.current.submitPunch('1234');
    });
    expect(result.current.status).toBe('ON_BREAK');

    await act(async () => {
      await result.current.submitPunch('1234');
    });

    expect(timelogsService.breakEnd).toHaveBeenCalledWith('s1', '1234');
    expect(result.current.status).toBe('CLOCKED_IN');
  });

  it('startBreak() calls breakStart while CLOCKED_IN', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(timeLog());
    (timelogsService.breakStart as ReturnType<typeof vi.fn>).mockResolvedValue(
      timeLog({ breakStartAt: '2026-09-08T13:00:00.000Z' }),
    );
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));
    await act(async () => {
      await result.current.submitPunch('1234');
    });

    await act(async () => {
      await result.current.startBreak('1234');
    });

    expect(timelogsService.breakStart).toHaveBeenCalledWith('s1', '1234');
    expect(result.current.status).toBe('ON_BREAK');
  });

  it('submitPunch() surfaces an incorrect-PIN error without changing status', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('Incorrect PIN.', 401, 'INVALID_PIN'),
    );
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));

    await act(async () => {
      await result.current.submitPunch('0000');
    });

    expect(result.current.status).toBe('CLOCKED_OUT');
    expect(result.current.error).toBe('Incorrect PIN. Try again.');
  });

  it('submitPunch() resyncs verified status via GET current-status on a 409 ALREADY_CLOCKED_IN race', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This staff member already has an open shift.', 409, 'ALREADY_CLOCKED_IN'),
    );
    (timelogsService.getCurrentStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
      staffId: 's1',
      status: 'CLOCKED_IN',
      timeLog: timeLog(),
    });
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));

    await act(async () => {
      await result.current.submitPunch('1234');
    });

    expect(timelogsService.getCurrentStatus).toHaveBeenCalledWith('s1');
    expect(result.current.status).toBe('CLOCKED_IN');
    expect(result.current.currentTimeLog?.id).toBe('tl1');
    expect(result.current.error).toMatch(/already clocked in/i);
    expect(result.current.statusUnknown).toBe(false);
  });

  it('submitPunch() resyncs to the REAL server status (ON_BREAK) on a 409, not a guessed CLOCKED_IN', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This staff member already has an open shift.', 409, 'ALREADY_CLOCKED_IN'),
    );
    (timelogsService.getCurrentStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
      staffId: 's1',
      status: 'ON_BREAK',
      timeLog: timeLog({ breakStartAt: '2026-09-08T13:00:00.000Z' }),
    });
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));

    await act(async () => {
      await result.current.submitPunch('1234');
    });

    expect(timelogsService.getCurrentStatus).toHaveBeenCalledWith('s1');
    expect(result.current.status).toBe('ON_BREAK');
    expect(result.current.statusUnknown).toBe(false);
  });

  it('submitPunch() falls back to an explicit unknown-status state (never a guess) when the resync call itself fails', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This staff member already has an open shift.', 409, 'ALREADY_CLOCKED_IN'),
    );
    (timelogsService.getCurrentStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network down'));
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));
    const statusBeforeResync = result.current.status;

    await act(async () => {
      await result.current.submitPunch('1234');
    });

    expect(timelogsService.getCurrentStatus).toHaveBeenCalledWith('s1');
    expect(result.current.statusUnknown).toBe(true);
    expect(result.current.status).not.toBe('CLOCKED_IN');
    expect(result.current.status).toBe(statusBeforeResync);
    expect(result.current.error).toMatch(/status unknown/i);
  });

  it('reset() clears the identified staff and returns to CLOCKED_OUT', async () => {
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockResolvedValue(timeLog());
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));
    await act(async () => {
      await result.current.submitPunch('1234');
    });

    act(() => result.current.reset());

    expect(result.current.staffId).toBeNull();
    expect(result.current.status).toBe('CLOCKED_OUT');
    expect(result.current.currentTimeLog).toBeNull();
  });

  it('sets isSubmitting true while a punch is in flight', async () => {
    let resolvePunch: (value: unknown) => void = () => {};
    (timelogsService.clockIn as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise((resolve) => (resolvePunch = resolve)),
    );
    const { result } = renderHook(() => useTimeTracking(), { wrapper });
    act(() => result.current.selectStaff({ id: 's1', name: 'Jordan Lee' }));

    let punchPromise: Promise<void>;
    act(() => {
      punchPromise = result.current.submitPunch('1234');
    });
    await vi.waitFor(() => expect(result.current.isSubmitting).toBe(true));

    await act(async () => {
      resolvePunch(timeLog());
      await punchPromise;
    });
    expect(result.current.isSubmitting).toBe(false);
  });
});
