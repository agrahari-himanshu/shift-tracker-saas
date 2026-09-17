/**
 * Platform-admin company service (TDD §5's `platform-admin` module, US-F2.2).
 */
import type { PaginatedPlatformCompaniesResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const companyAdminService = {
  list: () => httpClient.get<PaginatedPlatformCompaniesResponseDto>('/platform/companies'),

  suspend: (companyId: string) => httpClient.post<void>(`/platform/companies/${companyId}/suspend`),

  reinstate: (companyId: string) => httpClient.post<void>(`/platform/companies/${companyId}/reinstate`),

  updatePaymentProvider: (companyId: string, paymentProvider: 'STRIPE' | 'RAZORPAY') =>
    httpClient.patch<void>(`/platform/companies/${companyId}/payment-provider`, { paymentProvider }),
};
