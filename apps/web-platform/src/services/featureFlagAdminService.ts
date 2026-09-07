/**
 * Platform-admin feature-flag service (TDD §5/§7, US-F2.3). Only write path for
 * `CompanyFeatureFlag` — never surfaced in `web-admin` (FDD §5).
 */
import type { CompanyFeatureFlagResponseDto, FeatureKey, UpdateFeatureFlagRequestDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const featureFlagAdminService = {
  list: (companyId: string) =>
    httpClient.get<CompanyFeatureFlagResponseDto[]>(`/platform/companies/${companyId}/feature-flags`),

  update: (companyId: string, key: FeatureKey, body: UpdateFeatureFlagRequestDto) =>
    httpClient.put<CompanyFeatureFlagResponseDto>(`/platform/companies/${companyId}/feature-flags/${key}`, body),
};
