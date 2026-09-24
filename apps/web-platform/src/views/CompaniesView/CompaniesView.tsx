import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { ConfirmDialog, DataTable, DataTableColumn, DataTableFilterDef, useTableFilters } from '@shift-tracker/ui';
import type { PlatformCompanyResponseDto } from '@shift-tracker/types';
import { useCompanyAdmin } from '../../hooks/useCompanyAdmin';
import { CompanyRow } from '../../components/CompanyRow';
import { Root } from './CompaniesView.styles';

/** Search over name/slug/owner email (frontend TDD §7.2 revision note, 2026-09-24). */
const COMPANY_SEARCH_FILTERS: DataTableFilterDef<PlatformCompanyResponseDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search companies',
    placeholder: 'Search by name, slug, or owner email…',
    matches: (company, value) => {
      const needle = value.toLowerCase();
      return (
        company.name.toLowerCase().includes(needle) ||
        company.slug.toLowerCase().includes(needle) ||
        company.ownerEmail.toLowerCase().includes(needle)
      );
    },
  },
];

interface PendingAction {
  companyId: string;
  companyName: string;
  action: 'suspend' | 'reinstate' | 'changeProvider';
  /** Only set for the 'changeProvider' action — the target provider value. */
  paymentProvider?: 'STRIPE' | 'RAZORPAY';
}

/**
 * US-F2.2 — calls `useCompanyAdmin()`, renders a `DataTable` of `CompanyRow`s
 * with a suspend/reinstate/change-provider action behind `ConfirmDialog`
 * (BILLING_FDD §5 — provider switching is consequential enough to confirm,
 * same as suspend/reinstate). Owns only local UI state (which company has a
 * pending confirm action) — all `Company` domain state, including the 409
 * provider-conflict outcome, lives in the composed hook.
 */
export function CompaniesView() {
  const { companies, isLoading, suspend, reinstate, updatePaymentProvider, providerErrors, clearProviderError } =
    useCompanyAdmin();
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    companies,
    COMPANY_SEARCH_FILTERS,
  );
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
      } else if (pending.action === 'reinstate') {
        await reinstate(pending.companyId);
      } else if (pending.paymentProvider) {
        await updatePaymentProvider(pending.companyId, pending.paymentProvider);
      }
      setPending(null);
    } finally {
      setIsConfirming(false);
    }
  }, [pending, suspend, reinstate, updatePaymentProvider]);

  const requestProviderChange = useCallback(
    (companyId: string, paymentProvider: 'STRIPE' | 'RAZORPAY') => {
      const company = companies.find((c) => c.id === companyId);
      // Retrying (or opening the dropdown again) clears any prior 409 for
      // this row so a stale error doesn't linger once the admin acts again.
      clearProviderError(companyId);
      setPending({ companyId, companyName: company?.name ?? '', action: 'changeProvider', paymentProvider });
    },
    [companies, clearProviderError],
  );

  const columns: DataTableColumn<PlatformCompanyResponseDto>[] = useMemo(
    () => [
      {
        key: 'name',
        label: 'Company',
        render: (company) => (
          <CompanyRow
            company={company}
            onSuspend={requestSuspend}
            onReinstate={requestReinstate}
            onProviderChange={requestProviderChange}
            providerError={providerErrors[company.id]}
          />
        ),
      },
    ],
    [requestSuspend, requestReinstate, requestProviderChange, providerErrors],
  );

  return (
    <Root>
      <Typography variant="h6">Companies</Typography>

      <DataTable
        columns={columns}
        rows={filteredRows}
        getRowKey={(company) => company.id}
        emptyMessage={isLoading ? 'Loading…' : 'No companies yet.'}
        filters={COMPANY_SEARCH_FILTERS}
        filterValues={filterValues}
        onFilterChange={setFilterValue}
        onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
      />

      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending?.action === 'suspend'
            ? 'Suspend company'
            : pending?.action === 'reinstate'
              ? 'Reinstate company'
              : 'Change payment provider'
        }
        description={
          pending?.action === 'suspend'
            ? `This blocks its Owners, Managers, and kiosks until reinstated.`
            : pending?.action === 'reinstate'
              ? `This restores ${pending?.companyName || 'this company'}'s access.`
              : `This switches ${pending?.companyName || 'this company'}'s payment provider to ${pending?.paymentProvider === 'RAZORPAY' ? 'Razorpay' : 'Stripe'}. Do this only if you understand the billing impact.`
        }
        confirmLabel={pending?.action === 'suspend' ? 'Suspend' : pending?.action === 'reinstate' ? 'Reinstate' : 'Change provider'}
        confirmColor={pending?.action === 'suspend' ? 'error' : 'primary'}
        isConfirming={isConfirming}
        onConfirm={handleConfirm}
        onCancel={() => setPending(null)}
      />
    </Root>
  );
}
