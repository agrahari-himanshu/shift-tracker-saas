import { useCallback, useEffect } from 'react';
import { useCompanyContext } from '../contexts/CompanyContext';
import { companyAdminService } from '../services/companyAdminService';

/**
 * Composed hook (frontend TDD §4.2, new per US-F2.2) — fetch-on-mount + the
 * suspend/reinstate round trip for a `Company` (TDD §5's `platform-admin`
 * module).
 */
export function useCompanyAdmin() {
  const { companies, setCompanies, isLoading, setIsLoading } = useCompanyContext();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await companyAdminService.list();
      setCompanies(result.items);
    } finally {
      setIsLoading(false);
    }
  }, [setIsLoading, setCompanies]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const suspend = useCallback(
    async (companyId: string) => {
      await companyAdminService.suspend(companyId);
      await refetch();
    },
    [refetch],
  );

  const reinstate = useCallback(
    async (companyId: string) => {
      await companyAdminService.reinstate(companyId);
      await refetch();
    },
    [refetch],
  );

  return { companies, isLoading, suspend, reinstate, refetch };
}
