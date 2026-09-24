import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { PayrollPolicyResponseDto } from '@shift-tracker/types';
import { ApiError } from '@shift-tracker/api-client';
import { usePayrollPolicy } from './usePayrollPolicy';
import { payrollPolicyService } from '../../services/payrollPolicyService';

vi.mock('../../services/payrollPolicyService', () => ({
  payrollPolicyService: {
    getCompanyPolicy: vi.fn(),
    putCompanyPolicy: vi.fn(),
    getRestaurantPolicy: vi.fn(),
    putRestaurantPolicy: vi.fn(),
  },
}));

const policy = {
  id: 'policy-1',
  scope: 'COMPANY' as const,
  companyId: 'company-1',
  restaurantId: null,
  roundingIncrementMinutes: 15,
  roundingDirection: 'NEAREST' as const,
  gracePeriodMinutes: 5,
  autoDeductBreakMinutes: 30,
  autoDeductBreakThresholdMinutes: 360,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
} as unknown as PayrollPolicyResponseDto;

describe('usePayrollPolicy', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches the company policy when scope is COMPANY', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValue(policy);
    const { result } = renderHook(() => usePayrollPolicy('COMPANY', 'company-1', null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(payrollPolicyService.getCompanyPolicy).toHaveBeenCalledWith('company-1');
    expect(result.current.policy).toEqual(policy);
  });

  it('fetches the restaurant policy when scope is RESTAURANT', async () => {
    vi.mocked(payrollPolicyService.getRestaurantPolicy).mockResolvedValue({ ...policy, scope: 'RESTAURANT', restaurantId: 'rest-1' });
    const { result } = renderHook(() => usePayrollPolicy('RESTAURANT', 'company-1', 'rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(payrollPolicyService.getRestaurantPolicy).toHaveBeenCalledWith('rest-1');
  });

  it('save() calls putCompanyPolicy and refetches when scope is COMPANY', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValue(policy);
    vi.mocked(payrollPolicyService.putCompanyPolicy).mockResolvedValue(policy);
    const { result } = renderHook(() => usePayrollPolicy('COMPANY', 'company-1', null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.save({
        roundingIncrementMinutes: 15,
        roundingDirection: 'NEAREST',
        gracePeriodMinutes: 5,
        autoDeductBreakMinutes: 30,
      });
    });
    expect(payrollPolicyService.putCompanyPolicy).toHaveBeenCalledWith('company-1', {
      roundingIncrementMinutes: 15,
      roundingDirection: 'NEAREST',
      gracePeriodMinutes: 5,
      autoDeductBreakMinutes: 30,
    });
    expect(payrollPolicyService.getCompanyPolicy).toHaveBeenCalledTimes(2);
  });

  it('falls back to null (form defaults) when the scope has no policy configured (404)', async () => {
    vi.mocked(payrollPolicyService.getRestaurantPolicy).mockRejectedValue(new ApiError('Not Found', 404));
    const { result } = renderHook(() => usePayrollPolicy('RESTAURANT', 'company-1', 'rest-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.policy).toBeNull();
  });

  it('does not swallow non-404 errors on an explicit refetch call', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValueOnce(policy);
    const { result } = renderHook(() => usePayrollPolicy('COMPANY', 'company-1', null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    vi.mocked(payrollPolicyService.getCompanyPolicy).mockRejectedValueOnce(new ApiError('Server error', 500));
    await act(async () => {
      await expect(result.current.refetch()).rejects.toThrow('Server error');
    });
  });

  it('refetches when scope or restaurantId changes', async () => {
    vi.mocked(payrollPolicyService.getCompanyPolicy).mockResolvedValue(policy);
    vi.mocked(payrollPolicyService.getRestaurantPolicy).mockResolvedValue({ ...policy, scope: 'RESTAURANT' });
    const { result, rerender } = renderHook(
      ({ scope, restaurantId }: { scope: 'COMPANY' | 'RESTAURANT'; restaurantId: string | null }) =>
        usePayrollPolicy(scope, 'company-1', restaurantId),
      { initialProps: { scope: 'COMPANY', restaurantId: null } },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    rerender({ scope: 'RESTAURANT', restaurantId: 'rest-1' });
    await waitFor(() => expect(payrollPolicyService.getRestaurantPolicy).toHaveBeenCalledWith('rest-1'));
  });
});
