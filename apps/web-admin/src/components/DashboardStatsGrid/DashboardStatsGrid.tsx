import { memo } from 'react';
import { StatTile } from '@shift-tracker/ui';
import type { DashboardSummaryResponseDto } from '@shift-tracker/types';
import { Grid } from './DashboardStatsGrid.styles';

export interface DashboardStatsGridProps {
  summary: DashboardSummaryResponseDto | null;
  isLoading: boolean;
}

/**
 * Pure component (frontend TDD §3/§11) — renders the 4 dashboard summary
 * counters (backend TDD §18.2) as `StatTile`s. No context/fetching; `summary`
 * being `null` (still loading, or not yet fetched) just renders `'—'`
 * placeholders rather than the component reaching for its own loading state.
 */
export const DashboardStatsGrid = memo(function DashboardStatsGrid({ summary, isLoading }: DashboardStatsGridProps) {
  const display = (value: number | undefined) => (isLoading || value === undefined ? '—' : value);

  return (
    <Grid>
      <StatTile label="Open shifts" value={display(summary?.openShiftCount)} />
      <StatTile label="Open time logs" value={display(summary?.openTimeLogCount)} />
      <StatTile label="Pending corrections" value={display(summary?.pendingCorrectionCount)} />
      <StatTile label="Active staff" value={display(summary?.activeStaffCount)} />
    </Grid>
  );
});
