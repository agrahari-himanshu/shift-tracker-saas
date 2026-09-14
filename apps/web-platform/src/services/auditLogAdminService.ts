/**
 * Platform-admin audit-log service (backend `GET /platform/audit-log`, TDD §13.3's
 * audited-model list — the one sanctioned cross-tenant reader). Nested filters
 * mirror `ListPlatformAuditLogQueryDto`: `companyId`/`entityType` are optional,
 * omitting `companyId` intentionally returns rows across every tenant.
 *
 * Written against the described contract per the executor's instructions — a
 * concurrently-landing backend-engineer task adds the controller route this
 * calls. Until that lands, this 404s; nothing here should need to change once
 * it does, since `ListPlatformAuditLogQueryDto`/`PaginatedAuditLogResponseDto`
 * already exist in `@shift-tracker/types`.
 */
import type { ListPlatformAuditLogQueryDto, PaginatedAuditLogResponseDto } from '@shift-tracker/types';
import { httpClient } from './apiClient';

export const auditLogAdminService = {
  list: (query: ListPlatformAuditLogQueryDto) => {
    const params = new URLSearchParams();
    if (query.companyId) params.set('companyId', query.companyId);
    if (query.entityType) params.set('entityType', query.entityType);
    if (query.page != null) params.set('page', String(query.page));
    if (query.pageSize != null) params.set('pageSize', String(query.pageSize));
    const search = params.toString();
    return httpClient.get<PaginatedAuditLogResponseDto>(`/platform/audit-log${search ? `?${search}` : ''}`);
  },
};
