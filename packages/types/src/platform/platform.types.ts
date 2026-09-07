/**
 * Platform-admin-only DTO shapes (TDD §5 `platform-admin` module). These are never
 * imported by `web-admin` — only `web-platform` (FDD §5's platform/company boundary).
 */

import type { CompanyStatus } from '../company/company.types';

export interface PlatformCompanyResponseDto {
  id: string;
  name: string;
  slug: string;
  status: CompanyStatus;
  ownerEmail: string;
  createdAt: string;
}

export interface PlatformCompanyListResponseDto {
  items: PlatformCompanyResponseDto[];
  total: number;
  page: number;
  pageSize: number;
}
