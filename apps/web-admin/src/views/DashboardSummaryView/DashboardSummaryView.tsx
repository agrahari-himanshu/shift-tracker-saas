import { Typography } from '@mui/material';
import { useReporting } from '../../hooks/useReporting';
import { DashboardStatsGrid } from '../../components/DashboardStatsGrid';
import { Root } from './DashboardSummaryView.styles';

export interface DashboardSummaryViewProps {
  companyId: string;
}

/**
 * Composes `useReporting` (fetch-on-mount half, frontend TDD §11) +
 * `DashboardStatsGrid`. No local UI state needed — there's no picker/dialog
 * here, just a read-only summary that refetches only via `useReporting`'s
 * own mount effect.
 */
export function DashboardSummaryView({ companyId }: DashboardSummaryViewProps) {
  const { dashboardSummary, isDashboardLoading } = useReporting(companyId, null);

  return (
    <Root>
      <Typography variant="h6">Dashboard</Typography>
      <DashboardStatsGrid summary={dashboardSummary} isLoading={isDashboardLoading} />
    </Root>
  );
}
