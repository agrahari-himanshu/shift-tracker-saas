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
const RESTAURANT_NAME_KEY = 'shift-tracker.kiosk.restaurantName';

export interface StoredDeviceEnrollment {
  deviceId: string;
  restaurantId: string;
  // Display-only convenience (the header chip's label) cached from the redeem response —
  // not the tenant-scoping identifier (`restaurantId` remains that). Optional so enrollment
  // records persisted by a prior build of this store (before this field existed) still
  // hydrate correctly instead of being treated as missing/corrupt.
  restaurantName?: string;
  deviceToken: string;
}

export const deviceTokenStore = {
  get(): StoredDeviceEnrollment | null {
    const deviceToken = localStorage.getItem(DEVICE_TOKEN_KEY);
    const deviceId = localStorage.getItem(DEVICE_ID_KEY);
    const restaurantId = localStorage.getItem(RESTAURANT_ID_KEY);
    if (!deviceToken || !deviceId || !restaurantId) return null;
    const restaurantName = localStorage.getItem(RESTAURANT_NAME_KEY);
    return { deviceToken, deviceId, restaurantId, restaurantName: restaurantName ?? undefined };
  },

  set(enrollment: StoredDeviceEnrollment): void {
    localStorage.setItem(DEVICE_TOKEN_KEY, enrollment.deviceToken);
    localStorage.setItem(DEVICE_ID_KEY, enrollment.deviceId);
    localStorage.setItem(RESTAURANT_ID_KEY, enrollment.restaurantId);
    if (enrollment.restaurantName) {
      localStorage.setItem(RESTAURANT_NAME_KEY, enrollment.restaurantName);
    } else {
      localStorage.removeItem(RESTAURANT_NAME_KEY);
    }
  },

  clear(): void {
    localStorage.removeItem(DEVICE_TOKEN_KEY);
    localStorage.removeItem(DEVICE_ID_KEY);
    localStorage.removeItem(RESTAURANT_ID_KEY);
    localStorage.removeItem(RESTAURANT_NAME_KEY);
  },

  getToken(): string | null {
    return localStorage.getItem(DEVICE_TOKEN_KEY);
  },
};
