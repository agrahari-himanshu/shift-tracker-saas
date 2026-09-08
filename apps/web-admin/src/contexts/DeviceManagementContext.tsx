import { useState } from 'react';
import createContainer from 'constate';
import type { DeviceResponseDto, EnrollmentCodeResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. `Device`'s WS event
 * (`device.revoked`, per the project's table) targets `web-kiosk`'s own
 * `DeviceContext`, telling an enrolled kiosk it's been cut off — it's not a
 * `web-admin` list-refresh signal, so this context does not subscribe to it;
 * `useDeviceManagement` refetches after its own mutations instead, same as
 * `TeamContext`.
 */
function useDeviceManagementContextValue() {
  const [devices, setDevices] = useState<DeviceResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [enrollmentCode, setEnrollmentCode] = useState<EnrollmentCodeResponseDto | null>(null);

  return { devices, setDevices, isLoading, setIsLoading, enrollmentCode, setEnrollmentCode };
}

export const [DeviceManagementProvider, useDeviceManagementContext] = createContainer(
  useDeviceManagementContextValue,
);
