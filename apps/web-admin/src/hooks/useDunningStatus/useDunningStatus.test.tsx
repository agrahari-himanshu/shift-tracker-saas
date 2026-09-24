import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { SubscriptionResponseDto } from '@shift-tracker/types';
import { ApiError } from '@shift-tracker/api-client';
import { useDunningStatus } from './useDunningStatus';
import { billingService } from '../../services/billingService';

vi.mock('../../services/billingService', () => ({
  billingService: {
    getSubscription: vi.fn(),
  },
}));

describe('useDunningStatus', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not fetch when enabled is false', async () => {
    const { result } = renderHook(() => useDunningStatus(false));
    expect(billingService.getSubscription).not.toHaveBeenCalled();
    expect(result.current.dunningStatus).toBeNull();
  });

  it('fetches and exposes dunningStatus when enabled is true', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue({
      dunningStatus: 'PAST_DUE',
    } as unknown as SubscriptionResponseDto);
    const { result } = renderHook(() => useDunningStatus(true));
    await waitFor(() => expect(result.current.dunningStatus).toBe('PAST_DUE'));
    expect(billingService.getSubscription).toHaveBeenCalledTimes(1);
  });

  it('normalizes a 404 (no subscription yet) to "NONE"', async () => {
    vi.mocked(billingService.getSubscription).mockRejectedValue(new ApiError('Not Found', 404));
    const { result } = renderHook(() => useDunningStatus(true));
    await waitFor(() => expect(result.current.dunningStatus).toBe('NONE'));
  });

  it('re-fetches when enabled flips from false to true', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue({
      dunningStatus: 'ACTIVE',
    } as unknown as SubscriptionResponseDto);
    const { result, rerender } = renderHook(({ enabled }: { enabled: boolean }) => useDunningStatus(enabled), {
      initialProps: { enabled: false },
    });
    expect(billingService.getSubscription).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(billingService.getSubscription).toHaveBeenCalledTimes(1));
    expect(result.current.dunningStatus).toBe('ACTIVE');
  });
});
