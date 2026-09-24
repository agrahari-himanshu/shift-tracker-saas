import { useCallback, useEffect } from 'react';
import type { FeatureKey } from '@shift-tracker/types';
import { useFeatureFlagContext } from '../../contexts/FeatureFlagContext';
import { featureFlagAdminService } from '../../services/featureFlagAdminService';

/**
 * Composed hook (frontend TDD §4.2 table, new per US-F2.3) — catalog + override
 * reads/writes for one company (backend TDD §7). `web-platform`-only; never
 * imported by `web-admin` (FDD §5).
 */
export function useFeatureFlagAdmin(companyId: string) {
  const { flags, setFlags, isLoading, setIsLoading } = useFeatureFlagContext();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await featureFlagAdminService.list(companyId);
      setFlags(result);
    } finally {
      setIsLoading(false);
    }
  }, [companyId, setIsLoading, setFlags]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const setOverride = useCallback(
    async (key: FeatureKey, enabled: boolean) => {
      await featureFlagAdminService.update(companyId, key, { enabled });
      await refetch();
    },
    [companyId, refetch],
  );

  return { flags, isLoading, setOverride, refetch };
}
