import { useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { DataTable, DataTableColumn, DataTableFilterBar, DataTableFilterDef } from '@shift-tracker/ui';
import type { AuditLogEntryResponseDto } from '@shift-tracker/types';
import { useAuditLogViewer } from '../../hooks/useAuditLogViewer';
import { AuditLogEntryRow } from '../../components/AuditLogEntryRow';
import { Root } from './AuditLogViewerView.styles';

/**
 * Filter bar defs for `DataTableFilterBar`, used standalone here (per that
 * component's own doc comment) rather than via `useTableFilters` — `companyId`
 * and `entityType` are server-side query params with no local `matches`
 * predicate to run (hence the always-true stub), while `q` filters only the
 * rows already loaded on the current page (frontend TDD §7.2 revision note,
 * 2026-09-24) since this view is server-paginated.
 */
const AUDIT_LOG_FILTERS: DataTableFilterDef<AuditLogEntryResponseDto>[] = [
  {
    key: 'companyId',
    kind: 'search',
    label: 'Company ID',
    placeholder: 'Filter by company ID…',
    matches: () => true,
  },
  {
    key: 'entityType',
    kind: 'search',
    label: 'Entity type',
    placeholder: 'Filter by entity type…',
    matches: () => true,
  },
  {
    key: 'q',
    kind: 'search',
    label: 'Search loaded entries',
    placeholder: 'Search by action, entity ID, or actor…',
    matches: (entry, value) => {
      const needle = value.toLowerCase();
      return (
        entry.action.toLowerCase().includes(needle) ||
        entry.entityId.toLowerCase().includes(needle) ||
        entry.actorUserId.toLowerCase().includes(needle)
      );
    },
  },
];

/**
 * Platform audit-log viewer (known-gaps list item 1) — calls
 * `useAuditLogViewer()`, renders a filterable (companyId/entityType), paginated
 * `DataTable` of `AuditLogEntryRow`s. `web-platform`-only (this is the one
 * sanctioned cross-tenant reader, TDD §13.3) — never composed into
 * `web-admin`'s router.
 *
 * Against `GET /platform/audit-log`'s described contract
 * (`?companyId=&entityType=&page=`) — a concurrently-landing backend-engineer
 * task adds the controller route; this view/hook build against the DTO shapes
 * that already exist in `@shift-tracker/types` and will simply 404 until that
 * route lands.
 */
export function AuditLogViewerView() {
  const {
    entries,
    isLoading,
    companyId,
    entityType,
    page,
    pageCount,
    setCompanyIdFilter,
    setEntityTypeFilter,
    setPage,
  } = useAuditLogViewer();
  const [search, setSearch] = useState('');

  const columns: DataTableColumn<AuditLogEntryResponseDto>[] = useMemo(
    () => [
      {
        key: 'id',
        label: 'Audit log entry',
        render: (entry) => <AuditLogEntryRow entry={entry} />,
      },
    ],
    [],
  );

  const filteredEntries = useMemo(() => {
    if (search === '') return entries;
    const searchFilter = AUDIT_LOG_FILTERS.find((filter) => filter.key === 'q');
    return searchFilter ? entries.filter((entry) => searchFilter.matches(entry, search)) : entries;
  }, [entries, search]);

  const filterValues = { companyId, entityType, q: search };
  const activeFilterCount = [companyId, entityType, search].filter((value) => value !== '').length;

  const handleFilterChange = (key: string, value: string) => {
    if (key === 'companyId') setCompanyIdFilter(value);
    else if (key === 'entityType') setEntityTypeFilter(value);
    else setSearch(value);
  };

  const handleFiltersReset = () => {
    setCompanyIdFilter('');
    setEntityTypeFilter('');
    setSearch('');
  };

  return (
    <Root>
      <Typography variant="h6">Audit log</Typography>

      <DataTableFilterBar
        filters={AUDIT_LOG_FILTERS}
        values={filterValues}
        onChange={handleFilterChange}
        onReset={activeFilterCount > 0 ? handleFiltersReset : undefined}
        activeFilterCount={activeFilterCount}
      />

      <DataTable
        columns={columns}
        rows={filteredEntries}
        getRowKey={(entry) => entry.id}
        emptyMessage={isLoading ? 'Loading…' : 'No audit log entries yet.'}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
      />
    </Root>
  );
}
