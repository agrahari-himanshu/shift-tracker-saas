import { memo } from 'react';
import type { StackProps } from '@mui/material/Stack';
import { StyledCard } from './Card.styles';

export interface CardProps extends StackProps {
  /**
   * Max width of the card, expressed in MUI spacing units (i.e. the card's
   * `maxWidth` becomes `theme.spacing(maxWidthUnits)`). Defaults to 50 —
   * the width the kiosk PIN-screen redesign used. Callers needing a
   * different width pass this instead of reaching for `sx`.
   */
  maxWidthUnits?: number;
}

/**
 * Generic domain-free "white surface" card (frontend TDD §6) — props in,
 * JSX out, no context/fetching. Extracted from the kiosk PIN-screen
 * redesign's local styled `Card` so any app can reuse the same surface
 * treatment without re-declaring it.
 */
export const Card = memo(function Card({ maxWidthUnits = 50, ...props }: CardProps) {
  return <StyledCard $maxWidthUnits={maxWidthUnits} {...props} />;
});
