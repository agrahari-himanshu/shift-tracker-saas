import { styled } from '@mui/material/styles';
import { ButtonBase, Typography } from '@mui/material';

// Marine Design System — "Content Card (Flat / Inline Title)"
// (marine-design-system.md §Organisms → Content Card): flat bordered card,
// no shadow, `radius-lg` (12px), 24px padding, 16px internal gap. Hover only
// swaps the border to primary — the DS explicitly calls out "no box-shadow —
// border only" for this card variant.
// Styled directly off `ButtonBase` (not `Stack` passed via `component`) —
// `.MuiButtonBase-root`'s zero-border/padding reset and this class have equal
// CSS specificity, so whichever the emotion cache inserts second wins the
// cascade; styling `ButtonBase` itself keeps the reset and the card look in
// the same rule set instead of racing it.
export const Root = styled(ButtonBase)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: theme.spacing(2),
  padding: theme.spacing(3),
  borderRadius: 12,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  cursor: 'pointer',
  textAlign: 'left',
  width: '100%',
  transition: 'border-color 0.12s',
  '&:hover': {
    borderColor: theme.palette.primary.main,
  },
})) as any;

// `.content-card-title`: 18px / 600 / black. No 18px step exists in the
// project's typography scale (theme/typography.ts), so this reuses the
// nearest existing token (`subtitle1.fontSize`, 16px) instead of a one-off
// pixel value.
export const TitleText = styled(Typography)(({ theme }) => ({
  fontSize: theme.typography.subtitle1.fontSize,
  fontWeight: theme.typography.fontWeightBold,
  lineHeight: 1.3,
  color: theme.palette.text.primary,
})) as any;

// `.content-card-subtitle`-equivalent secondary line: 14px / 400 / dark-gray.
export const DescriptionText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: theme.typography.body2.fontSize,
  lineHeight: 1.5,
})) as any;
