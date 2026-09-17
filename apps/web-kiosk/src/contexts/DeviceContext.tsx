import { useState } from 'react';
import createContainer from 'constate';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching/persistence. Owns
 * the current enrollment (or lack of one); `useDeviceEnrollment` is the
 * composed hook that hydrates this from `deviceTokenStore` on mount, redeems a
 * code, and will (once the kiosk's punch UI exists) subscribe to the
 * `device.revoked` WS event per the project's DeviceContext↔device.revoked
 * table entry — not added yet, since there's no punch UI to force back to the
 * enrollment screen until Phase 5 lands.
 */
function useDeviceContextValue() {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState<string | null>(null);
  const [deviceToken, setDeviceToken] = useState<string | null>(null);

  return {
    deviceId,
    setDeviceId,
    restaurantId,
    setRestaurantId,
    restaurantName,
    setRestaurantName,
    deviceToken,
    setDeviceToken,
    isEnrolled: Boolean(deviceId && deviceToken),
  };
}

export const [DeviceProvider, useDeviceContext] = createContainer(useDeviceContextValue);
