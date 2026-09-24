import { useCallback, useEffect } from 'react';
import type { DisableMfaRequestDto, VerifyMfaRequestDto } from '@shift-tracker/types';
import { useMfaContext } from '../../contexts/MfaContext';
import { mfaService } from '../../services/mfaService';

/**
 * Composed hook (frontend TDD §4.2) — owns the enroll/verify/disable round
 * trips against `mfaService` and syncs `MfaContext`'s state, plus a
 * fetch-on-mount of the real `isEnabled` status from `GET /auth/mfa/status`
 * (closes the gap flagged when this was first built: there is now a status
 * read, so a page load/reload no longer relies on optimistic-only tracking).
 * Every mutation after that keeps `isEnabled` current locally instead of
 * refetching — the outcome of enroll/verify/disable is already known.
 */
export function useMfa() {
  const {
    enrollment,
    setEnrollment,
    recoveryCodes,
    setRecoveryCodes,
    isEnabled,
    setIsEnabled,
    isLoading,
    setIsLoading,
  } = useMfaContext();

  const refetchStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const status = await mfaService.getStatus();
      setIsEnabled(status.enabled);
    } finally {
      setIsLoading(false);
    }
  }, [setIsEnabled, setIsLoading]);

  useEffect(() => {
    refetchStatus();
    // Fetch once on mount only, per frontend TDD §4.2's "domain hook owns
    // fetch-on-mount" shape — no WS event backs MFA, so nothing else should
    // re-trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEnrollment = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await mfaService.enroll();
      setEnrollment(result);
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [setEnrollment, setIsLoading]);

  const confirmEnrollment = useCallback(
    async (body: VerifyMfaRequestDto) => {
      setIsLoading(true);
      try {
        const result = await mfaService.verify(body);
        setRecoveryCodes(result.recoveryCodes);
        setIsEnabled(true);
        setEnrollment(null);
        return result;
      } finally {
        setIsLoading(false);
      }
    },
    [setRecoveryCodes, setIsEnabled, setEnrollment, setIsLoading],
  );

  const disable = useCallback(
    async (body: DisableMfaRequestDto) => {
      setIsLoading(true);
      try {
        await mfaService.disable(body);
        setIsEnabled(false);
        setRecoveryCodes(null);
      } finally {
        setIsLoading(false);
      }
    },
    [setIsEnabled, setRecoveryCodes, setIsLoading],
  );

  const cancelEnrollment = useCallback(() => {
    setEnrollment(null);
  }, [setEnrollment]);

  const acknowledgeRecoveryCodes = useCallback(() => {
    setRecoveryCodes(null);
  }, [setRecoveryCodes]);

  return {
    enrollment,
    recoveryCodes,
    isEnabled,
    isLoading,
    refetchStatus,
    startEnrollment,
    confirmEnrollment,
    disable,
    cancelEnrollment,
    acknowledgeRecoveryCodes,
  };
}
