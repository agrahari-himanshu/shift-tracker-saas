import { useState } from 'react';
import createContainer from 'constate';
import type { PlatformCompanyResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only. No WS subscription: no realtime
 * event exists for cross-company platform-admin data in TDD §10's catalog, so
 * `useCompanyAdmin` refetches after its own suspend/reinstate mutations.
 */
function useCompanyContextValue() {
  const [companies, setCompanies] = useState<PlatformCompanyResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { companies, setCompanies, isLoading, setIsLoading };
}

export const [CompanyProvider, useCompanyContext] = createContainer(useCompanyContextValue);
