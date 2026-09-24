import { useState } from 'react';
import createContainer from 'constate';
import type { EnrollMfaResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. Mirrors
 * `DeviceManagementContext`'s shape for a one-time-reveal action result:
 * `enrollment` holds the in-progress `secret`/`otpauthUri` between
 * `POST /auth/mfa/enroll` and the confirming `POST /auth/mfa/verify`;
 * `recoveryCodes` holds the one-time-reveal batch `verify` returns.
 *
 * No WS event backs MFA (not in the project's event table) — `useMfa`
 * refetches/updates via its own mutations only, same as `useTeamManagement`
 * and `useDeviceManagement`.
 *
 * `isEnabled` is hydrated once from `GET /auth/mfa/status` on mount (see
 * `useMfa`'s fetch-on-mount effect) and then kept current optimistically
 * from this session's own enroll/disable calls, without a refetch after
 * every mutation — the same "domain hook owns fetch-on-mount + local
 * update" shape as `useDeviceManagement`.
 */
function useMfaContextValue() {
  const [enrollment, setEnrollment] = useState<EnrollMfaResponseDto | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  return {
    enrollment,
    setEnrollment,
    recoveryCodes,
    setRecoveryCodes,
    isEnabled,
    setIsEnabled,
    isLoading,
    setIsLoading,
  };
}

export const [MfaProvider, useMfaContext] = createContainer(useMfaContextValue);
