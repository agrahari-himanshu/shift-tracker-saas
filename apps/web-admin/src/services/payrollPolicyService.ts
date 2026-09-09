/**
 * Payroll policy service (backend TDD §8, `CompanyPayrollPolicyController` +
 * `RestaurantPayrollPolicyController`). Two independent scopes — the caller
 * (`usePayrollPolicy`) decides which pair of methods to call.
 */
import type { PayrollPolicyResponseDto, UpsertPayrollPolicyRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const payrollPolicyService = {
  getCompanyPolicy: (companyId: string) =>
    httpClient.get<PayrollPolicyResponseDto>(`/companies/${companyId}/payroll-policy`),

  putCompanyPolicy: (companyId: string, body: UpsertPayrollPolicyRequestDto) =>
    httpClient.put<PayrollPolicyResponseDto>(`/companies/${companyId}/payroll-policy`, body),

  getRestaurantPolicy: (restaurantId: string) =>
    httpClient.get<PayrollPolicyResponseDto>(`/restaurants/${restaurantId}/payroll-policy`),

  putRestaurantPolicy: (restaurantId: string, body: UpsertPayrollPolicyRequestDto) =>
    httpClient.put<PayrollPolicyResponseDto>(`/restaurants/${restaurantId}/payroll-policy`, body),
};
