import { useCallback, useEffect, useState } from 'react';
import type { PayrollPolicyResponseDto, UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';
import { ApiError } from '@shift-tracker/api-client';
import { payrollPolicyService } from '../../services/payrollPolicyService';

/**
 * Composed hook (frontend TDD §4.2) — resolves/writes `PayrollAdjustmentPolicy`
 * at company or restaurant scope. No raw `constate` context: this is a
 * single-record, low-churn resource with no WS event to react to (policy
 * changes are always the result of this hook's own `save`), matching
 * `RestaurantContext`'s documented "no WS, low-churn" exception.
 */
export function usePayrollPolicy(scope: 'COMPANY' | 'RESTAURANT', companyId: string, restaurantId: string | null) {
  const [policy, setPolicy] = useState<PayrollPolicyResponseDto | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result =
        scope === 'COMPANY'
          ? await payrollPolicyService.getCompanyPolicy(companyId)
          : await payrollPolicyService.getRestaurantPolicy(restaurantId as string);
      setPolicy(result);
    } catch (err) {
      // 404 is the backend's documented signal for "no policy configured yet
      // at this scope" (payroll-policies.service.ts) — fall back to the
      // form's defaults instead of leaving a stale policy from another scope.
      if (err instanceof ApiError && err.status === 404) {
        setPolicy(null);
      } else {
        throw err;
      }
    } finally {
      setIsLoading(false);
    }
  }, [scope, companyId, restaurantId]);

  useEffect(() => {
    if (scope === 'RESTAURANT' && !restaurantId) return;
    refetch();
  }, [refetch, scope, restaurantId]);

  const save = useCallback(
    async (body: UpsertPayrollPolicyRequestDto) => {
      if (scope === 'RESTAURANT' && !restaurantId) return;
      if (scope === 'COMPANY') {
        await payrollPolicyService.putCompanyPolicy(companyId, body);
      } else {
        await payrollPolicyService.putRestaurantPolicy(restaurantId as string, body);
      }
      await refetch();
    },
    [scope, companyId, restaurantId, refetch],
  );

  return { policy, isLoading, save, refetch };
}
