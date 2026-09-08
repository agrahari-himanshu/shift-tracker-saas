import { memo } from 'react';
import { ButtonBase } from '@mui/material';
import { DescriptionText, Root, TitleText } from './DashboardNavCard.styles';

export interface DashboardNavCardProps {
  title: string;
  description: string;
  onNavigate: () => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no routing. `onNavigate` is
 * a callback prop; the View decides what it does (e.g. `navigate(path)`).
 */
export const DashboardNavCard = memo(function DashboardNavCard({ title, description, onNavigate }: DashboardNavCardProps) {
  return (
    <ButtonBase component={Root} onClick={onNavigate} focusRipple>
      <TitleText variant="body1">{title}</TitleText>
      <DescriptionText variant="body2">{description}</DescriptionText>
    </ButtonBase>
  );
});
