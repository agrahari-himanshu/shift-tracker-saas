/**
 * Persisted device-enrollment holder.
 *
 * Unlike `web-admin`'s access JWT (in-memory only, per TDD §6 — a human's tab),
 * the kiosk device token identifies a physical, unattended device that is meant
 * to stay enrolled indefinitely (TDD §9: the device JWT deliberately carries no
 * expiry claim). A browser refresh or restart on that same kiosk must not force
 * re-enrollment, so this uses `localStorage` (survives tab/browser restarts),
 * not `sessionStorage` (cleared on tab close) or in-memory (cleared on refresh).
 * Revocation is handled server-side (`device.revoked` invalidates the token by
 * `jti`/`revokedAt` lookup, not by expiring this client-side copy).
 */
const DEVICE_TOKEN_KEY = 'shift-tracker.kiosk.deviceToken';
const DEVICE_ID_KEY = 'shift-tracker.kiosk.deviceId';
const RESTAURANT_ID_KEY = 'shift-tracker.kiosk.restaurantId';

export interface StoredDeviceEnrollment {
  deviceId: string;
  restaurantId: string;
  deviceToken: string;
}

export const deviceTokenStore = {
  get(): StoredDeviceEnrollment | null {
    const deviceToken = localStorage.getItem(DEVICE_TOKEN_KEY);
    const deviceId = localStorage.getItem(DEVICE_ID_KEY);
    const restaurantId = localStorage.getItem(RESTAURANT_ID_KEY);
    if (!deviceToken || !deviceId || !restaurantId) return null;
    return { deviceToken, deviceId, restaurantId };
  },

  set(enrollment: StoredDeviceEnrollment): void {
    localStorage.setItem(DEVICE_TOKEN_KEY, enrollment.deviceToken);
    localStorage.setItem(DEVICE_ID_KEY, enrollment.deviceId);
    localStorage.setItem(RESTAURANT_ID_KEY, enrollment.restaurantId);
  },

  clear(): void {
    localStorage.removeItem(DEVICE_TOKEN_KEY);
    localStorage.removeItem(DEVICE_ID_KEY);
    localStorage.removeItem(RESTAURANT_ID_KEY);
  },

  getToken(): string | null {
    return localStorage.getItem(DEVICE_TOKEN_KEY);
  },
};
