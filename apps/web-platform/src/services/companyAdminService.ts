/**
 * Platform-admin company service (TDD §5's `platform-admin` module, US-F2.2).
 */
import type { PlatformCompanyListResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const companyAdminService = {
  list: () => httpClient.get<PlatformCompanyListResponseDto>('/platform/companies'),

  suspend: (companyId: string) => httpClient.post<void>(`/platform/companies/${companyId}/suspend`),

  reinstate: (companyId: string) => httpClient.post<void>(`/platform/companies/${companyId}/reinstate`),
};
