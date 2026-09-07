import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { ConfirmDialog, DataTable, DataTableColumn } from '@shift-tracker/ui';
import type { PlatformCompanyResponseDto } from '@shift-tracker/types';
import { useCompanyAdmin } from '../../hooks/useCompanyAdmin';
import { CompanyRow } from '../../components/CompanyRow';
import { Root } from './CompaniesView.styles';

interface PendingAction {
  companyId: string;
  companyName: string;
  action: 'suspend' | 'reinstate';
}

/**
 * US-F2.2 — calls `useCompanyAdmin()`, renders a `DataTable` of `CompanyRow`s
 * with a suspend/reinstate action behind `ConfirmDialog`. Owns only local UI
 * state (which company has a pending confirm action) — all `Company` domain
 * state lives in the composed hook.
 */
export function CompaniesView() {
  const { companies, isLoading, suspend, reinstate } = useCompanyAdmin();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const requestSuspend = useCallback(
    (companyId: string) => {
      const company = companies.find((c) => c.id === companyId);
      setPending({ companyId, companyName: company?.name ?? '', action: 'suspend' });
    },
    [companies],
  );

  const requestReinstate = useCallback(
    (companyId: string) => {
      const company = companies.find((c) => c.id === companyId);
      setPending({ companyId, companyName: company?.name ?? '', action: 'reinstate' });
    },
    [companies],
  );

  const handleConfirm = useCallback(async () => {
    if (!pending) return;
    setIsConfirming(true);
    try {
      if (pending.action === 'suspend') {
        await suspend(pending.companyId);
      } else {
        await reinstate(pending.companyId);
      }
      setPending(null);
    } finally {
      setIsConfirming(false);
    }
  }, [pending, suspend, reinstate]);

  const columns: DataTableColumn<PlatformCompanyResponseDto>[] = useMemo(
    () => [
      {
        key: 'name',
        label: 'Company',
        render: (company) => <CompanyRow company={company} onSuspend={requestSuspend} onReinstate={requestReinstate} />,
      },
    ],
    [requestSuspend, requestReinstate],
  );

  return (
    <Root>
      <Typography variant="h6">Companies</Typography>

      <DataTable
        columns={columns}
        rows={companies}
        getRowKey={(company) => company.id}
        emptyMessage={isLoading ? 'Loading…' : 'No companies yet.'}
      />

      <ConfirmDialog
        open={Boolean(pending)}
        title={pending?.action === 'suspend' ? 'Suspend company' : 'Reinstate company'}
        description={
          pending?.action === 'suspend'
            ? `This blocks its Owners, Managers, and kiosks until reinstated.`
            : `This restores ${pending?.companyName || 'this company'}'s access.`
        }
        confirmLabel={pending?.action === 'suspend' ? 'Suspend' : 'Reinstate'}
        confirmColor={pending?.action === 'suspend' ? 'error' : 'primary'}
        isConfirming={isConfirming}
        onConfirm={handleConfirm}
        onCancel={() => setPending(null)}
      />
    </Root>
  );
}
