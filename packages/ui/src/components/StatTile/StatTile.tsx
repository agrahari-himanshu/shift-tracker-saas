import { memo, type ReactNode } from 'react';
import { LabelRow, LabelText, Root, ValueText } from './StatTile.styles';

export interface StatTileProps {
  label: string;
  value: number | string;
  icon?: ReactNode;
}

/**
 * KPI display (frontend TDD §3.1) — dashboards §6 of FDD roadmap, phase 6
 * reporting. Pure: props in, JSX out, no context/fetching. Callers (e.g.
 * `DashboardStatsGrid`) own how `value` was computed/fetched.
 */
export const StatTile = memo(function StatTile({ label, value, icon }: StatTileProps) {
  return (
    <Root>
      <LabelRow>
        {icon}
        <LabelText variant="body2">{label}</LabelText>
      </LabelRow>
      <ValueText variant="h4">{value}</ValueText>
    </Root>
  );
});
