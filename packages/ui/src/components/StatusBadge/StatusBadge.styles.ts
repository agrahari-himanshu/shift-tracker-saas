import { styled } from '@mui/material/styles';
import { Chip } from '@mui/material';

// Marine Design System "status" chip variant (marine-design-system.md §Chip →
// Variant: status): tinted background + colored text, 12px/600, pill radius
// (radius handled globally by MuiChip theme override). Each semantic color
// swaps the tint/text pair instead of MUI's default solid-fill treatment.
export const StyledChip = styled(Chip)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightMedium,
  fontSize: theme.typography.body2.fontSize,
  '&.MuiChip-colorSuccess': {
    backgroundColor: theme.palette.success.light,
    color: theme.palette.success.main,
  },
  '&.MuiChip-colorError': {
    backgroundColor: theme.palette.error.light,
    color: theme.palette.error.main,
  },
  '&.MuiChip-colorWarning': {
    backgroundColor: theme.palette.warning.light,
    color: theme.palette.warning.main,
  },
  '&.MuiChip-colorInfo': {
    backgroundColor: theme.palette.info.light,
    color: theme.palette.info.main,
  },
  '&.MuiChip-colorDefault': {
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.secondary,
  },
})) as any;
