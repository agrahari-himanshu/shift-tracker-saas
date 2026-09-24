import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftProvider } from '../../contexts/ShiftContext';
import { useShiftManagement } from './useShiftManagement';
import { shiftService } from '../../services/shiftService';
import { schedulesAiService } from '../../services/schedulesAiService';
import { wsClient } from '../../services/apiClient';

const showToast = vi.fn();
vi.mock('@shift-tracker/ui', async () => {
  const actual = await vi.importActual<typeof import('@shift-tracker/ui')>('@shift-tracker/ui');
  return { ...actual, useToast: () => ({ show: showToast }) };
});

vi.mock('../../services/shiftService', () => ({
  shiftService: { listShifts: vi.fn(), createShift: vi.fn(), updateShift: vi.fn(), deleteShift: vi.fn() },
}));
vi.mock('../../services/schedulesAiService', () => ({
  schedulesAiService: { generate: vi.fn(), publish: vi.fn() },
}));
vi.mock('../../services/apiClient', () => ({
  wsClient: {
    on: vi.fn(),
    off: vi.fn(),
    joinRestaurant: vi.fn().mockResolvedValue(undefined),
    leaveRestaurant: vi.fn(),
  },
}));

const publishedShift = {
  id: 'shift-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  staffId: 'staff-1',
  startTime: '2026-09-14T09:00:00.000Z',
  endTime: '2026-09-14T17:00:00.000Z',
  source: 'MANUAL',
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
} as unknown as ShiftResponseDto;

const draftShift = {
  ...publishedShift,
  id: 'shift-2',
  source: 'AI_GENERATED',
  draftBatchId: 'job-1',
  publishedAt: null,
} as unknown as ShiftResponseDto;

describe('useShiftManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(shiftService.listShifts).mockResolvedValue([publishedShift]);
  });

  it('fetches shifts on mount and exposes only published ones as `shifts`', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(shiftService.listShifts).toHaveBeenCalledWith('rest-1');
    expect(result.current.shifts).toEqual([publishedShift]);
  });

  it('createShift calls the service and refetches', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(shiftService.createShift).mockResolvedValue(publishedShift);
    await act(async () => {
      await result.current.createShift({ staffId: 'staff-1', startTime: 'x', endTime: 'y' });
    });
    expect(shiftService.createShift).toHaveBeenCalledWith('rest-1', { staffId: 'staff-1', startTime: 'x', endTime: 'y' });
    expect(shiftService.listShifts).toHaveBeenCalledTimes(2);
  });

  it('generateAiDraft stores the returned jobId as activeJobId', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(schedulesAiService.generate).mockResolvedValue({ jobId: 'job-1' });
    await act(async () => {
      await result.current.generateAiDraft({ weekStartDate: '2026-09-14', staffIds: ['staff-1'] });
    });
    expect(result.current.activeJobId).toBe('job-1');
  });

  it('derives draftShifts from shifts matching activeJobId with no publishedAt', async () => {
    vi.mocked(shiftService.listShifts).mockResolvedValue([publishedShift, draftShift]);
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(schedulesAiService.generate).mockResolvedValue({ jobId: 'job-1' });
    await act(async () => {
      await result.current.generateAiDraft({ weekStartDate: '2026-09-14', staffIds: ['staff-1'] });
    });
    expect(result.current.draftShifts).toEqual([draftShift]);
  });

  it('publishAiDraft calls schedulesAiService.publish and clears activeJobId', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    vi.mocked(schedulesAiService.generate).mockResolvedValue({ jobId: 'job-1' });
    await act(async () => {
      await result.current.generateAiDraft({ weekStartDate: '2026-09-14', staffIds: ['staff-1'] });
    });
    vi.mocked(schedulesAiService.publish).mockResolvedValue({ draftBatchId: 'job-1', publishedCount: 1 });
    await act(async () => {
      await result.current.publishAiDraft();
    });
    expect(schedulesAiService.publish).toHaveBeenCalledWith('rest-1', 'job-1');
    expect(result.current.activeJobId).toBeNull();
  });

  it('subscribes to shift.published and schedule.ai_job.completed on mount', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(wsClient.on).toHaveBeenCalledWith('shift.published', expect.any(Function));
    expect(wsClient.on).toHaveBeenCalledWith('schedule.ai_job.completed', expect.any(Function));
  });

  it('debounces a burst of shift.published WS events into a single refetch', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const publishedCall = vi.mocked(wsClient.on).mock.calls.find(([event]) => event === 'shift.published');
    const handlePublished = publishedCall?.[1] as (payload: unknown) => void;

    expect(shiftService.listShifts).toHaveBeenCalledTimes(1);

    // A burst of 3 events fired in quick succession, each well within the ~250ms debounce
    // window — should collapse into exactly one refetch, not three.
    act(() => handlePublished({ restaurantId: 'rest-1' }));
    await new Promise((resolve) => setTimeout(resolve, 80));
    act(() => handlePublished({ restaurantId: 'rest-1' }));
    await new Promise((resolve) => setTimeout(resolve, 80));
    act(() => handlePublished({ restaurantId: 'rest-1' }));

    // Still within the debounce window from the last event — no refetch yet.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(shiftService.listShifts).toHaveBeenCalledTimes(1);

    // Past the debounce window from the last event — exactly one collapsed refetch.
    await waitFor(() => expect(shiftService.listShifts).toHaveBeenCalledTimes(2));
  });

  it('shows a toast when schedule.ai_job.completed fires, scoped to this restaurantId', async () => {
    const { result } = renderHook(() => useShiftManagement('rest-1'), { wrapper: ShiftProvider });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const completedCall = vi.mocked(wsClient.on).mock.calls.find(([event]) => event === 'schedule.ai_job.completed');
    const handleCompleted = completedCall?.[1] as (payload: unknown) => void;

    act(() => {
      handleCompleted({ restaurantId: 'other-restaurant', jobId: 'job-2', shiftCount: 3 });
    });
    expect(showToast).not.toHaveBeenCalled();
    expect(result.current.activeJobId).toBeNull();

    act(() => {
      handleCompleted({ restaurantId: 'rest-1', jobId: 'job-1', shiftCount: 5 });
    });
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('5'), 'info');
    expect(result.current.activeJobId).toBe('job-1');
  });
});
