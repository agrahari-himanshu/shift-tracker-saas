import { useCallback, useEffect } from 'react';
import { useDeviceManagementContext } from '../../contexts/DeviceManagementContext';
import { deviceService } from '../../services/deviceService';

/**
 * Composed hook (frontend TDD §4.2) — owns fetch-on-mount for a restaurant's
 * `Device` list plus the enrollment-code generation and revoke round trips.
 * One hook owning generation + list + revoke, mirroring `useTeamManagement`'s
 * "one hook per relationship" shape rather than splitting into three hooks that
 * could drift on refetch timing.
 *
 * No WS subscription here — `device.revoked` (per the project's event table)
 * targets the enrolled kiosk's own `DeviceContext`, not this admin list; this
 * hook refetches after its own mutations instead, same as `useTeamManagement`.
 */
export function useDeviceManagement(restaurantId: string) {
  const { devices, setDevices, isLoading, setIsLoading, enrollmentCode, setEnrollmentCode } =
    useDeviceManagementContext();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await deviceService.listDevices(restaurantId);
      setDevices(result);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId, setIsLoading, setDevices]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const generateCode = useCallback(async () => {
    const result = await deviceService.generateEnrollmentCode(restaurantId);
    setEnrollmentCode(result);
    return result;
  }, [restaurantId, setEnrollmentCode]);

  const clearCode = useCallback(() => {
    setEnrollmentCode(null);
  }, [setEnrollmentCode]);

  const revoke = useCallback(
    async (deviceId: string) => {
      await deviceService.revokeDevice(deviceId);
      await refetch();
    },
    [refetch],
  );

  return { devices, isLoading, enrollmentCode, generateCode, clearCode, revoke, refetch };
}
