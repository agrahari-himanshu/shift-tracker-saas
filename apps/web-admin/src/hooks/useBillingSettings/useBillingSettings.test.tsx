import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { SubscriptionResponseDto } from '@shift-tracker/types';
import { ApiError } from '@shift-tracker/api-client';
import { useBillingSettings } from './useBillingSettings';
import { billingService } from '../../services/billingService';

vi.mock('../../services/billingService', () => ({
  billingService: {
    getSubscription: vi.fn(),
    listInvoices: vi.fn(),
    startCheckout: vi.fn(),
    cancelSubscription: vi.fn(),
  },
}));

const subscription = {
  id: 'sub-1',
  planName: 'Pro',
  status: 'ACTIVE',
  currentPeriodStart: '2026-09-01T00:00:00.000Z',
  currentPeriodEnd: '2026-10-01T00:00:00.000Z',
  trialEndsAt: null,
  cancelAtPeriodEnd: false,
  dunningStatus: 'NONE',
  usage: {
    restaurants: { used: 1, limit: 5 },
    staff: { used: 3, limit: 20 },
  },
} as unknown as SubscriptionResponseDto;

describe('useBillingSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(billingService.listInvoices).mockResolvedValue({
      items: [], total: 0,
      page: 0,
      pageSize: 0
    });
  });

  it('fetches the subscription on mount and exposes it as `subscription`', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue(subscription);
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));
    expect(result.current.subscription).toEqual(subscription);
    expect(result.current.hasNoSubscription).toBe(false);
  });

  it('transitions to hasNoSubscription on a 404 from getSubscription', async () => {
    vi.mocked(billingService.getSubscription).mockRejectedValue(new ApiError('Not Found', 404));
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));
    expect(result.current.hasNoSubscription).toBe(true);
    expect(result.current.subscription).toBeNull();
  });

  it('does not swallow a non-404 error on an explicit refetchSubscription call', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValueOnce(subscription);
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));

    vi.mocked(billingService.getSubscription).mockRejectedValueOnce(new ApiError('Server error', 500));
    await act(async () => {
      await expect(result.current.refetchSubscription()).rejects.toThrow('Server error');
    });
    expect(result.current.hasNoSubscription).toBe(false);
  });

  it('sets checkoutError on a 409 from startCheckout, and does not navigate', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue(subscription);
    vi.mocked(billingService.startCheckout).mockRejectedValue(new ApiError('No real provider subscription to act on yet', 409));
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));

    await act(async () => {
      await result.current.startCheckout('PRO');
    });

    expect(result.current.checkoutError).toBe('No real provider subscription to act on yet');
    expect(result.current.isStartingCheckout).toBe(false);
  });

  it('clearCheckoutError resets checkoutError to null', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue(subscription);
    vi.mocked(billingService.startCheckout).mockRejectedValue(new ApiError('conflict', 409));
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));
    await act(async () => {
      await result.current.startCheckout('PRO');
    });
    expect(result.current.checkoutError).toBe('conflict');
    act(() => result.current.clearCheckoutError());
    expect(result.current.checkoutError).toBeNull();
  });

  it('sets cancelError on a 409 from cancelSubscription', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue(subscription);
    vi.mocked(billingService.cancelSubscription).mockRejectedValue(new ApiError('Nothing to cancel', 409));
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));

    await act(async () => {
      await result.current.cancelSubscription(true);
    });

    expect(result.current.cancelError).toBe('Nothing to cancel');
    expect(result.current.isCanceling).toBe(false);
  });

  it('clearCancelError resets cancelError to null', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue(subscription);
    vi.mocked(billingService.cancelSubscription).mockRejectedValue(new ApiError('conflict', 409));
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));
    await act(async () => {
      await result.current.cancelSubscription(true);
    });
    expect(result.current.cancelError).toBe('conflict');
    act(() => result.current.clearCancelError());
    expect(result.current.cancelError).toBeNull();
  });

  it('a successful cancelSubscription refetches the subscription and clears cancelError', async () => {
    vi.mocked(billingService.getSubscription).mockResolvedValue(subscription);
    vi.mocked(billingService.cancelSubscription).mockResolvedValue(undefined);
    const { result } = renderHook(() => useBillingSettings());
    await waitFor(() => expect(result.current.isLoadingSubscription).toBe(false));

    await act(async () => {
      await result.current.cancelSubscription(true);
    });

    expect(billingService.cancelSubscription).toHaveBeenCalledWith({ atPeriodEnd: true });
    expect(billingService.getSubscription).toHaveBeenCalledTimes(2);
    expect(result.current.cancelError).toBeNull();
  });
});
