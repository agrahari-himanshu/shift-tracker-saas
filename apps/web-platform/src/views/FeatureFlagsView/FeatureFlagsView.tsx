import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { DataTable, DataTableColumn, DataTableFilterDef, useTableFilters } from '@shift-tracker/ui';
import type { CompanyFeatureFlagResponseDto, FeatureKey } from '@shift-tracker/types';
import { useFeatureFlagAdmin } from '../../hooks/useFeatureFlagAdmin';
import { FeatureFlagRow } from '../../components/FeatureFlagRow';
import { Root } from './FeatureFlagsView.styles';

export interface FeatureFlagsViewProps {
  companyId: string;
}

/** Search over the feature key/description (frontend TDD §7.2 revision note, 2026-09-24). */
const FEATURE_FLAG_SEARCH_FILTERS: DataTableFilterDef<CompanyFeatureFlagResponseDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search features',
    placeholder: 'Search by feature key or description…',
    matches: (flag, value) => {
      const needle = value.toLowerCase();
      return flag.key.toLowerCase().includes(needle) || flag.description.toLowerCase().includes(needle);
    },
  },
];

/**
 * US-F2.3 — calls `useFeatureFlagAdmin(companyId)`, renders a `DataTable` of
 * `FeatureFlagRow`s. `web-platform`-only (FDD §5) — never composed into
 * `web-admin`'s router.
 */
export function FeatureFlagsView({ companyId }: FeatureFlagsViewProps) {
  const { flags, isLoading, setOverride } = useFeatureFlagAdmin(companyId);
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    flags,
    FEATURE_FLAG_SEARCH_FILTERS,
  );
  const [savingKey, setSavingKey] = useState<FeatureKey | null>(null);

  const handleToggle = useCallback(
    async (key: FeatureKey, enabled: boolean) => {
      setSavingKey(key);
      try {
        await setOverride(key, enabled);
      } finally {
        setSavingKey(null);
      }
    },
    [setOverride],
  );

  const columns: DataTableColumn<CompanyFeatureFlagResponseDto>[] = useMemo(
    () => [
      {
        key: 'key',
        label: 'Feature',
        render: (flag) => <FeatureFlagRow flag={flag} isSaving={savingKey === flag.key} onToggle={handleToggle} />,
      },
    ],
    [savingKey, handleToggle],
  );

  return (
    <Root>
      <Typography variant="h6">Feature flags</Typography>
      <DataTable
        columns={columns}
        rows={filteredRows}
        getRowKey={(flag) => flag.key}
        emptyMessage={isLoading ? 'Loading…' : 'No features in the catalog yet.'}
        filters={FEATURE_FLAG_SEARCH_FILTERS}
        filterValues={filterValues}
        onFilterChange={setFilterValue}
        onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
      />
    </Root>
  );
}
