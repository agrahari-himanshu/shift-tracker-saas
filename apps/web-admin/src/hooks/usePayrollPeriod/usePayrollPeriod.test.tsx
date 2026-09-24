import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { usePayrollPeriod } from './usePayrollPeriod';
import { payrollPeriodService } from '../../services/payrollPeriodService';

vi.mock('../../services/payrollPeriodService', () => ({
  payrollPeriodService: {
    listPeriods: vi.fn(),
    lock: vi.fn(),
    reopen: vi.fn(),
  },
}));

const period = {
  id: 'period-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  periodStart: '2026-09-01T00:00:00.000Z',
  periodEnd: '2026-09-15T00:00:00.000Z',
  status: 'OPEN' as const,
  lockedAt: null,
  lockedByUserId: null,
  reopenedAt: null,
  reopenedByUserId: null,
  needsReexport: false,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
} as unknown as PayrollPeriodResponseDto;

describe('usePayrollPeriod', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches the period covering today for the restaurant', async () => {
    vi.mocked(payrollPeriodService.listPeriods).mockResolvedValue([period]);
    const { result } = renderHook(() => usePayrollPeriod('rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(payrollPeriodService.listPeriods).toHaveBeenCalledWith('rest-1', expect.any(String));
    expect(result.current.period).toEqual(period);
  });

  it('exposes null when no period covers today', async () => {
    vi.mocked(payrollPeriodService.listPeriods).mockResolvedValue([]);
    const { result } = renderHook(() => usePayrollPeriod('rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.period).toBeNull();
  });

  it('lock() calls payrollPeriodService.lock and updates the period in place', async () => {
    vi.mocked(payrollPeriodService.listPeriods).mockResolvedValue([period]);
    vi.mocked(payrollPeriodService.lock).mockResolvedValue({ ...period, status: 'LOCKED', needsReexport: false });
    const { result } = renderHook(() => usePayrollPeriod('rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.lock();
    });

    expect(payrollPeriodService.lock).toHaveBeenCalledWith('period-1');
    expect(result.current.period?.status).toBe('LOCKED');
  });

  it('reopen() calls payrollPeriodService.reopen and updates the period in place', async () => {
    const locked = { ...period, status: 'LOCKED' as const };
    vi.mocked(payrollPeriodService.listPeriods).mockResolvedValue([locked]);
    vi.mocked(payrollPeriodService.reopen).mockResolvedValue({ ...locked, status: 'OPEN', needsReexport: true });
    const { result } = renderHook(() => usePayrollPeriod('rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.reopen();
    });

    expect(payrollPeriodService.reopen).toHaveBeenCalledWith('period-1');
    expect(result.current.period?.status).toBe('OPEN');
    expect(result.current.period?.needsReexport).toBe(true);
  });

  it('lock()/reopen() are no-ops when there is no period', async () => {
    vi.mocked(payrollPeriodService.listPeriods).mockResolvedValue([]);
    const { result } = renderHook(() => usePayrollPeriod('rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.lock();
      await result.current.reopen();
    });

    expect(payrollPeriodService.lock).not.toHaveBeenCalled();
    expect(payrollPeriodService.reopen).not.toHaveBeenCalled();
  });
});
