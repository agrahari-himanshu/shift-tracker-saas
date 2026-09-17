import { useMemo } from 'react';
import { Typography } from '@mui/material';
import { DataTable, DataTableColumn, TextField } from '@shift-tracker/ui';
import type { AuditLogEntryResponseDto } from '@shift-tracker/types';
import { useAuditLogViewer } from '../../hooks/useAuditLogViewer';
import { AuditLogEntryRow } from '../../components/AuditLogEntryRow';
import { Filters, Root } from './AuditLogViewerView.styles';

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

  return (
    <Root>
      <Typography variant="h6">Audit log</Typography>

      <Filters>
        <TextField label="Company ID" value={companyId} onChange={setCompanyIdFilter} />
        <TextField label="Entity type" value={entityType} onChange={setEntityTypeFilter} />
      </Filters>

      <DataTable
        columns={columns}
        rows={entries}
        getRowKey={(entry) => entry.id}
        emptyMessage={isLoading ? 'Loading…' : 'No audit log entries yet.'}
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
      />
    </Root>
  );
}
