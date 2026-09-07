import React, { createContext, useContext, useState, ReactNode } from 'react';

/**
 * Device context for kiosk.
 * Minimal Phase 0 skeleton; will expand in Phase 1 with device enrollment/revocation.
 * NOTE: kiosk does NOT have StaffContext or useTimeTracking — those are added when
 * real clock-in/out endpoints exist in Phase 1.
 */

export interface DeviceContextValue {
  deviceId: string | null;
  setDeviceId: (id: string | null) => void;
  isEnrolled: boolean;
}

const DeviceContext = createContext<DeviceContextValue | undefined>(undefined);

export function DeviceProvider({ children }: { children: ReactNode }) {
  const [deviceId, setDeviceId] = useState<string | null>(null);

  return (
    <DeviceContext.Provider value={{ deviceId, setDeviceId, isEnrolled: !!deviceId }}>
      {children}
    </DeviceContext.Provider>
  );
}

export function useDeviceContext() {
  const context = useContext(DeviceContext);
  if (!context) {
    throw new Error('useDeviceContext must be used within DeviceProvider');
  }
  return context;
}
