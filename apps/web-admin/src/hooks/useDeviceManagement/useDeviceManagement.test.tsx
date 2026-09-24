import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { DeviceManagementProvider } from '../../contexts/DeviceManagementContext';
import { useDeviceManagement } from './useDeviceManagement';
import { deviceService } from '../../services/deviceService';

vi.mock('../../services/deviceService', () => ({
  deviceService: {
    listDevices: vi.fn(),
    generateEnrollmentCode: vi.fn(),
    revokeDevice: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <DeviceManagementProvider>{children}</DeviceManagementProvider>
);

const devices = [
  { id: 'd1', companyId: 'c1', restaurantId: 'r1', revokedAt: null, lastSeenAt: null, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'd2', companyId: 'c1', restaurantId: 'r1', revokedAt: null, lastSeenAt: '2026-09-08T00:00:00.000Z', createdAt: '2026-09-02T00:00:00.000Z' },
];

describe('useDeviceManagement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches devices for the restaurant on mount', async () => {
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    const { result } = renderHook(() => useDeviceManagement('r1'), { wrapper });

    await waitFor(() => expect(result.current.devices).toHaveLength(2));
    expect(deviceService.listDevices).toHaveBeenCalledWith('r1');
  });

  it('generateCode() calls the service and stores the returned code/expiry', async () => {
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.generateEnrollmentCode as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: '482913',
      expiresAt: '2026-09-08T12:10:00.000Z',
    });
    const { result } = renderHook(() => useDeviceManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.devices).toHaveLength(2));

    await act(async () => {
      await result.current.generateCode();
    });

    expect(deviceService.generateEnrollmentCode).toHaveBeenCalledWith('r1');
    expect(result.current.enrollmentCode).toEqual({ code: '482913', expiresAt: '2026-09-08T12:10:00.000Z' });
  });

  it('clearCode() clears the stored enrollment code', async () => {
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.generateEnrollmentCode as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: '482913',
      expiresAt: '2026-09-08T12:10:00.000Z',
    });
    const { result } = renderHook(() => useDeviceManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.devices).toHaveLength(2));

    await act(async () => {
      await result.current.generateCode();
    });
    expect(result.current.enrollmentCode).not.toBeNull();

    act(() => {
      result.current.clearCode();
    });
    expect(result.current.enrollmentCode).toBeNull();
  });

  it('revoke() calls the service and refetches devices', async () => {
    (deviceService.listDevices as ReturnType<typeof vi.fn>).mockResolvedValue(devices);
    (deviceService.revokeDevice as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeviceManagement('r1'), { wrapper });
    await waitFor(() => expect(result.current.devices).toHaveLength(2));

    await act(async () => {
      await result.current.revoke('d2');
    });

    expect(deviceService.revokeDevice).toHaveBeenCalledWith('d2');
    expect(deviceService.listDevices).toHaveBeenCalledTimes(2);
  });
});
