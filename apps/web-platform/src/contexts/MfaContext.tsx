import { useState } from 'react';
import createContainer from 'constate';
import type { EnrollMfaResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — mirrors `web-admin`'s `MfaContext`.
 * `isEnabled` is hydrated once from `GET /auth/mfa/status` on mount (see
 * `useMfa`'s fetch-on-mount effect) and kept current optimistically from
 * this session's own enroll/disable calls thereafter.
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
