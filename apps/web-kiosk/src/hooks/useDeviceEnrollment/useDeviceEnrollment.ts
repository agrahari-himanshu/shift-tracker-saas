import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@shift-tracker/api-client';
import { useDeviceContext } from '../../contexts/DeviceContext';
import { deviceService } from '../../services/deviceService';
import { deviceTokenStore } from '../../services/deviceTokenStore';

/**
 * Maps the backend's `errorCode` (TDD §9's domain exceptions) to the message
 * shown at the kiosk. Branches on `errorCode`, not the raw message string,
 * since that's the stable discriminator the backend actually guarantees.
 */
function errorMessageFor(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.errorCode) {
      case 'ENROLLMENT_CODE_ALREADY_CONSUMED':
        return 'This code was already used. Ask your manager for a new one.';
      case 'ENROLLMENT_CODE_EXPIRED':
        return 'This code has expired. Ask your manager for a new one.';
      default:
        return 'That code isn’t valid. Check it and try again.';
    }
  }
  return 'That code isn’t valid. Check it and try again.';
}

/**
 * Composed hook (frontend TDD §4.2) — owns hydrate-on-mount from
 * `deviceTokenStore` (the kiosk may already be enrolled from a prior session)
 * plus the `POST /devices/redeem` round trip. Mirrors `useTeamManagement`'s
 * shape: one hook owning the whole enrollment lifecycle rather than splitting
 * hydrate/redeem into hooks that could drift on what "enrolled" means.
 */
export function useDeviceEnrollment() {
  const {
    deviceId,
    setDeviceId,
    restaurantId,
    setRestaurantId,
    restaurantName,
    setRestaurantName,
    deviceToken,
    setDeviceToken,
    isEnrolled,
  } = useDeviceContext();
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = deviceTokenStore.get();
    if (stored) {
      setDeviceId(stored.deviceId);
      setRestaurantId(stored.restaurantId);
      setRestaurantName(stored.restaurantName ?? null);
      setDeviceToken(stored.deviceToken);
    }
    // Hydrate once, on mount, from whatever this physical device persisted last time.
  }, [setDeviceId, setRestaurantId, setRestaurantName, setDeviceToken]);

  const redeem = useCallback(async (code: string) => {
    setIsRedeeming(true);
    setError(null);
    try {
      const result = await deviceService.redeem(code);
      // `DeviceRedeemResponseDto`'s device identifier field is `id` (TDD §13),
      // not `deviceId` — normalize to `deviceTokenStore`'s shape here.
      const enrollment = {
        deviceId: result.id,
        restaurantId: result.restaurantId,
        restaurantName: result.restaurantName,
        deviceToken: result.deviceToken,
      };
      deviceTokenStore.set(enrollment);
      setDeviceId(enrollment.deviceId);
      setRestaurantId(enrollment.restaurantId);
      setRestaurantName(enrollment.restaurantName ?? null);
      setDeviceToken(enrollment.deviceToken);
    } catch (err) {
      setError(errorMessageFor(err));
    } finally {
      setIsRedeeming(false);
    }
  }, [setDeviceId, setRestaurantId, setRestaurantName, setDeviceToken]);

  const clearError = useCallback(() => setError(null), []);

  return { deviceId, restaurantId, restaurantName, deviceToken, isEnrolled, isRedeeming, error, redeem, clearError };
}
