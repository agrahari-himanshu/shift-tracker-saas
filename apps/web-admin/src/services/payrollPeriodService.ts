/**
 * Payroll period service (backend TDD §8.3, payroll-period locking / C3). Mirrors
 * `payrollPolicyService`'s shape — thin wrappers over `httpClient`, no business logic.
 * `lock`/`reopen` are the only two state-transition endpoints; there is no separate
 * "unlock" endpoint — `reopen` is it (per the backend contract).
 */
import type { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const payrollPeriodService = {
  listPeriods: (restaurantId: string, coveringDate?: string) =>
    httpClient.get<PayrollPeriodResponseDto[]>(
      `/restaurants/${restaurantId}/payroll-periods${coveringDate ? `?coveringDate=${encodeURIComponent(coveringDate)}` : ''}`,
    ),

  lock: (periodId: string) => httpClient.post<PayrollPeriodResponseDto>(`/payroll-periods/${periodId}/lock`),

  reopen: (periodId: string) => httpClient.post<PayrollPeriodResponseDto>(`/payroll-periods/${periodId}/reopen`),
};
