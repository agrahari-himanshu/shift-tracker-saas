import { styled } from '@mui/material/styles';
import { Box } from '@mui/material';

// Two generic, domain-free pill treatments (extracted from the kiosk
// PIN-screen redesign's local `OutlinedChip`/`ClockChip` — frontend TDD §6).
// Deliberately separate from `Chip.styles.ts`'s `STATUS_STYLED_MAP` /
// `PILL_STYLED_MAP` / `FINANCIAL_STYLED_MAP` machinery, which is coupled to
// booking-domain status colors — these two have no domain color map at all.

/** `outlined` variant: light border, paper background, secondary text. */
export const OutlinedPill = styled(Box)(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.75, 2),
  borderRadius: theme.spacing(12.5),
  border: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.secondary,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: theme.typography.fontWeightMedium,
  backgroundColor: theme.palette.background.paper,
})) as any;

/** `filled` variant: dark solid background, white text. */
export const FilledPill = styled(Box)(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.75, 2),
  borderRadius: theme.spacing(12.5),
  backgroundColor: theme.palette.common.black,
  color: theme.palette.common.white,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: theme.typography.fontWeightBold,
  fontVariantNumeric: 'tabular-nums',
})) as any;
