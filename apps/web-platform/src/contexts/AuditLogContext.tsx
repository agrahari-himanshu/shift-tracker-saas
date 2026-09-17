import { useState } from 'react';
import createContainer from 'constate';
import type { AuditLogEntryResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only, no fetching. `web-platform`-only
 * (this is the one sanctioned cross-tenant reader, TDD §13.3). The composed hook
 * (`useAuditLogViewer`) owns fetch + the companyId/entityType/page filter state.
 */
function useAuditLogContextValue() {
  const [entries, setEntries] = useState<AuditLogEntryResponseDto[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  return { entries, setEntries, total, setTotal, isLoading, setIsLoading };
}

export const [AuditLogProvider, useAuditLogContext] = createContainer(useAuditLogContextValue);
