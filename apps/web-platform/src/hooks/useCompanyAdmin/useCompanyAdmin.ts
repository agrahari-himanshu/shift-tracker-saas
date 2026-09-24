import { useCallback, useEffect, useState } from 'react';
import { useCompanyContext } from '../../contexts/CompanyContext';
import { companyAdminService } from '../../services/companyAdminService';

/**
 * Duck-typed check for the shared `ApiError` shape (`packages/api-client`'s
 * `ApiClient` throws it for any non-2xx response) without importing
 * `@shift-tracker/api-client` here — that import stays confined to
 * `services/` (frontend TDD §2's layering rule). We only need `.status`.
 */
function isApiErrorWithStatus(err: unknown, status: number): boolean {
  return err instanceof Error && 'status' in err && (err as { status: unknown }).status === status;
}

/**
 * Composed hook (frontend TDD §4.2, new per US-F2.2) — fetch-on-mount + the
 * suspend/reinstate round trip for a `Company` (TDD §5's `platform-admin`
 * module).
 */
export function useCompanyAdmin() {
  const { companies, setCompanies, isLoading, setIsLoading } = useCompanyContext();
  // Mutation-outcome state (frontend TDD §4.2) — the payment-provider 409
  // guard (BILLING_FDD §5) is a per-row blocking error surfaced inline on
  // that company's control, not a toast, so it's keyed by companyId here
  // rather than living as a generic error string.
  const [providerErrors, setProviderErrors] = useState<Record<string, string>>({});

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

  const updatePaymentProvider = useCallback(
    async (companyId: string, paymentProvider: 'STRIPE' | 'RAZORPAY') => {
      try {
        await companyAdminService.updatePaymentProvider(companyId, paymentProvider);
        setProviderErrors((prev) => {
          if (!(companyId in prev)) return prev;
          const { [companyId]: _removed, ...rest } = prev;
          return rest;
        });
        await refetch();
      } catch (err) {
        // The 409 (BILLING_FDD §5) means the company has a live provider
        // subscription — this is an expected, row-scoped outcome, not a bug,
        // so it's surfaced as inline state for CompaniesView to hand to that
        // row's CompanyRow rather than rethrown as a generic failure.
        if (isApiErrorWithStatus(err, 409)) {
          setProviderErrors((prev) => ({ ...prev, [companyId]: (err as Error).message }));
          return;
        }
        throw err;
      }
    },
    [refetch],
  );

  const clearProviderError = useCallback((companyId: string) => {
    setProviderErrors((prev) => {
      if (!(companyId in prev)) return prev;
      const { [companyId]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  return {
    companies,
    isLoading,
    suspend,
    reinstate,
    updatePaymentProvider,
    providerErrors,
    clearProviderError,
    refetch,
  };
}
