import { useCallback, useEffect } from 'react';
import type { DisableMfaRequestDto, VerifyMfaRequestDto } from '@shift-tracker/types';
import { useMfaContext } from '../../contexts/MfaContext';
import { mfaService } from '../../services/mfaService';

/**
 * Composed hook (frontend TDD §4.2) — mirrors `web-admin`'s `useMfa` verbatim
 * in shape (FDD §9.1 app boundary means this can't be shared code), including
 * the fetch-on-mount of `GET /auth/mfa/status`.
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
