import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import { DeviceProvider } from '../../contexts/DeviceContext';
import { useDeviceEnrollment } from './useDeviceEnrollment';
import { deviceService } from '../../services/deviceService';
import { deviceTokenStore } from '../../services/deviceTokenStore';

vi.mock('../../services/deviceService', () => ({
  deviceService: {
    redeem: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <DeviceProvider>{children}</DeviceProvider>;

describe('useDeviceEnrollment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deviceTokenStore.clear();
  });

  it('is not enrolled and has no error when no device is persisted', () => {
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });
    expect(result.current.isEnrolled).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('hydrates from a previously persisted enrollment on mount', () => {
    deviceTokenStore.set({ deviceId: 'd1', restaurantId: 'r1', restaurantName: 'Roundhay', deviceToken: 'jwt-abc' });
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });
    expect(result.current.isEnrolled).toBe(true);
    expect(result.current.restaurantName).toBe('Roundhay');
  });

  it('redeem() persists the returned token, restaurant name, and marks the device enrolled', async () => {
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'd1',
      restaurantId: 'r1',
      restaurantName: 'Roundhay',
      deviceToken: 'jwt-abc',
    });
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });

    await act(async () => {
      await result.current.redeem('482913');
    });

    expect(deviceService.redeem).toHaveBeenCalledWith('482913');
    expect(result.current.isEnrolled).toBe(true);
    expect(result.current.restaurantName).toBe('Roundhay');
    expect(deviceTokenStore.get()).toEqual({
      deviceId: 'd1',
      restaurantId: 'r1',
      restaurantName: 'Roundhay',
      deviceToken: 'jwt-abc',
    });
  });

  it('redeem() surfaces an "already consumed" error without enrolling', async () => {
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This enrollment code has already been redeemed.', 409, 'ENROLLMENT_CODE_ALREADY_CONSUMED'),
    );
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });

    await act(async () => {
      await result.current.redeem('482913');
    });

    expect(result.current.isEnrolled).toBe(false);
    expect(result.current.error).toBe('This code was already used. Ask your manager for a new one.');
  });

  it('redeem() surfaces an "expired" error without enrolling', async () => {
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This enrollment code has expired.', 400, 'ENROLLMENT_CODE_EXPIRED'),
    );
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });

    await act(async () => {
      await result.current.redeem('482913');
    });

    expect(result.current.isEnrolled).toBe(false);
    expect(result.current.error).toBe('This code has expired. Ask your manager for a new one.');
  });

  it('redeem() falls back to a generic invalid-code message for other errors', async () => {
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('This enrollment code is not valid.', 404, 'ENROLLMENT_CODE_INVALID'),
    );
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });

    await act(async () => {
      await result.current.redeem('000000');
    });

    expect(result.current.error).toBe('That code isn’t valid. Check it and try again.');
  });

  it('clearError() clears a previously set error', async () => {
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockRejectedValue(
      new ApiError('nope', 404, 'ENROLLMENT_CODE_INVALID'),
    );
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });
    await act(async () => {
      await result.current.redeem('000000');
    });
    expect(result.current.error).not.toBeNull();

    act(() => {
      result.current.clearError();
    });
    expect(result.current.error).toBeNull();
  });

  it('sets isRedeeming true while the request is in flight', async () => {
    let resolveRedeem: (value: unknown) => void = () => {};
    (deviceService.redeem as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise((resolve) => (resolveRedeem = resolve)),
    );
    const { result } = renderHook(() => useDeviceEnrollment(), { wrapper });

    let redeemPromise: Promise<void>;
    act(() => {
      redeemPromise = result.current.redeem('482913');
    });
    await waitFor(() => expect(result.current.isRedeeming).toBe(true));

    await act(async () => {
      resolveRedeem({ id: 'd1', restaurantId: 'r1', deviceToken: 'jwt-abc' });
      await redeemPromise;
    });
    expect(result.current.isRedeeming).toBe(false);
  });
});
