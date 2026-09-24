import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuditLogContext } from '../../contexts/AuditLogContext';
import { auditLogAdminService } from '../../services/auditLogAdminService';

const PAGE_SIZE = 20;

/**
 * Composed hook (frontend TDD §4.2, new for the audit-log viewer) — owns
 * fetch + the `companyId`/`entityType`/`page` filter state for
 * `GET /platform/audit-log` (backend TDD §13.3's audited-model list, the one
 * sanctioned cross-tenant reader). `web-platform`-only; never imported by
 * `web-admin` (mirrors `useFeatureFlagAdmin`'s platform-only convention).
 *
 * `page` here is 0-indexed to match `DataTable`'s pagination contract
 * (`usePagination`'s convention); the service call converts to the backend's
 * 1-indexed `page` query param.
 */
export function useAuditLogViewer() {
  const { entries, setEntries, total, setTotal, isLoading, setIsLoading } = useAuditLogContext();
  const [companyId, setCompanyId] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(0);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await auditLogAdminService.list({
        companyId: companyId || undefined,
        entityType: entityType || undefined,
        page: page + 1,
        pageSize: PAGE_SIZE,
      });
      setEntries(result.items);
      setTotal(result.total);
    } finally {
      setIsLoading(false);
    }
  }, [companyId, entityType, page, setIsLoading, setEntries, setTotal]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const setCompanyIdFilter = useCallback((value: string) => {
    setCompanyId(value);
    setPage(0);
  }, []);

  const setEntityTypeFilter = useCallback((value: string) => {
    setEntityType(value);
    setPage(0);
  }, []);

  const pageCount = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total]);

  return {
    entries,
    total,
    isLoading,
    companyId,
    entityType,
    page,
    pageCount,
    setCompanyIdFilter,
    setEntityTypeFilter,
    setPage,
    refetch,
  };
}
