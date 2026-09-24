import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDebouncedValue } from '@shift-tracker/ui';
import { useAuditLogContext } from '../../contexts/AuditLogContext';
import { auditLogAdminService } from '../../services/auditLogAdminService';

const PAGE_SIZE = 20;
const FILTER_DEBOUNCE_MS = 250;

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
 *
 * `companyId`/`entityType` are debounced at ~250ms (the same figure
 * `useTableFilters` and frontend TDD §7.4 use) before triggering a refetch —
 * these are server-side query params, so without debouncing, every keystroke
 * would refire the request (frontend TDD §7.2 revision note, 2026-09-24).
 * The returned `companyId`/`entityType` stay undebounced so the controlled
 * inputs remain responsive.
 */
export function useAuditLogViewer() {
  const { entries, setEntries, total, setTotal, isLoading, setIsLoading } = useAuditLogContext();
  const [companyId, setCompanyId] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(0);
  const debouncedCompanyId = useDebouncedValue(companyId, FILTER_DEBOUNCE_MS);
  const debouncedEntityType = useDebouncedValue(entityType, FILTER_DEBOUNCE_MS);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await auditLogAdminService.list({
        companyId: debouncedCompanyId || undefined,
        entityType: debouncedEntityType || undefined,
        page: page + 1,
        pageSize: PAGE_SIZE,
      });
      setEntries(result.items);
      setTotal(result.total);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedCompanyId, debouncedEntityType, page, setIsLoading, setEntries, setTotal]);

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
