import { memo, type ReactNode } from 'react';
import type { BoxProps } from '@mui/material/Box';
import { FilledPill, OutlinedPill } from './Pill.styles';

export interface PillProps extends Omit<BoxProps, 'children'> {
  variant?: 'outlined' | 'filled';
  /** Pill content. Either this or `children` may be used — `children` wins if both are given. */
  label?: ReactNode;
  children?: ReactNode;
}

/**
 * Generic, domain-free pill (frontend TDD §6) — props in, JSX out, no
 * context/fetching. Extracted from the kiosk PIN-screen redesign's local
 * `OutlinedChip`/`ClockChip`. Unlike `Chip` (booking-domain status colors
 * via `STATUS_STYLED_MAP`/`PILL_STYLED_MAP`/`FINANCIAL_STYLED_MAP`), `Pill`
 * has exactly two neutral variants and no color map — routed to a distinct
 * styled sub-component per variant, the same way `Chip` routes via
 * `getStyledComponent`, rather than a `$`-prefixed transient prop threaded
 * through a single styled component.
 */
export const Pill = memo(function Pill({ variant = 'outlined', label, children, ...props }: PillProps) {
  const StyledComponent = variant === 'filled' ? FilledPill : OutlinedPill;
  return <StyledComponent {...props}>{children ?? label}</StyledComponent>;
});
