import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { DataTable, DataTableColumn } from '@shift-tracker/ui';
import type { CompanyFeatureFlagResponseDto, FeatureKey } from '@shift-tracker/types';
import { useFeatureFlagAdmin } from '../../hooks/useFeatureFlagAdmin';
import { FeatureFlagRow } from '../../components/FeatureFlagRow';
import { Root } from './FeatureFlagsView.styles';

export interface FeatureFlagsViewProps {
  companyId: string;
}

/**
 * US-F2.3 — calls `useFeatureFlagAdmin(companyId)`, renders a `DataTable` of
 * `FeatureFlagRow`s. `web-platform`-only (FDD §5) — never composed into
 * `web-admin`'s router.
 */
export function FeatureFlagsView({ companyId }: FeatureFlagsViewProps) {
  const { flags, isLoading, setOverride } = useFeatureFlagAdmin(companyId);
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
        rows={flags}
        getRowKey={(flag) => flag.key}
        emptyMessage={isLoading ? 'Loading…' : 'No features in the catalog yet.'}
      />
    </Root>
  );
}
