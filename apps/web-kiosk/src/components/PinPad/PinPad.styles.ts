import { alpha, styled, CSSObject } from '@mui/material/styles';
import { Box, Stack } from '@mui/material';
import { Button, IconButton } from '@shift-tracker/ui';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(3),
}));

const shakeStyles: CSSObject = {
  '@keyframes pin-dots-shake': {
    '0%, 100%': { transform: 'translateX(0)' },
    '20%': { transform: 'translateX(-6px)' },
    '40%': { transform: 'translateX(6px)' },
    '60%': { transform: 'translateX(-4px)' },
    '80%': { transform: 'translateX(4px)' },
  },
};

export const DotsRow = styled(Box, {
  shouldForwardProp: (prop) => prop !== '$shake',
})<{ $shake?: boolean }>(({ theme, $shake }) => ({
  display: 'flex',
  gap: theme.spacing(1.5),
  minHeight: theme.spacing(4),
  alignItems: 'center',
  ...shakeStyles,
  animation: $shake ? 'pin-dots-shake 0.4s ease-in-out' : 'none',
}));

/** One square box per PIN position — replaces the earlier dot indicator (frontend TDD-driven
 * card redesign). Still purely props-driven: fill/active/error state is computed and passed
 * down by the View/`PinPad`, never read from context here.
 *
 * `$active` marks the single next box to receive input (like a focused text input's caret) —
 * it gets the blue focus ring. Boxes with `$filled` but not `$active` show a calmer, distinct
 * "already entered" look with no blue ring, so a completed box never reads as still-focused. */
export const PinBox = styled(Box, {
  shouldForwardProp: (prop) => prop !== '$filled' && prop !== '$active' && prop !== '$error',
})<{ $filled?: boolean; $active?: boolean; $error?: boolean }>(({ theme, $filled, $active, $error }) => ({
  width: theme.spacing(6),
  height: theme.spacing(6),
  borderRadius: theme.shape.borderRadius,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: `2px solid ${
    $error
      ? theme.palette.error.main
      : $active
        ? theme.palette.primary.main
        : $filled
          ? theme.palette.grey[400]
          : theme.palette.divider
  }`,
  boxShadow: $active && !$error ? `0 0 0 3px ${alpha(theme.palette.primary.main, 0.15)}` : 'none',
  backgroundColor: $error
    ? theme.palette.error.light
    : $filled
      ? theme.palette.grey[100]
      : theme.palette.background.paper,
  fontSize: theme.typography.h5.fontSize,
  fontWeight: theme.typography.h5.fontWeight,
  color: $error ? theme.palette.error.dark : theme.palette.text.primary,
  transition: theme.transitions.create(['background-color', 'border-color', 'box-shadow']),
}));

export const Grid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: theme.spacing(2),
}));

export const DigitButton = styled(Button)(({ theme }) => ({
  width: theme.spacing(9),
  height: theme.spacing(9),
  minWidth: theme.spacing(9),
  borderRadius: theme.shape.borderRadius,
  padding: 0,
  fontSize: theme.typography.h4.fontSize,
  fontWeight: theme.typography.h4.fontWeight,
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.primary,
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: 'none',
  '&:hover': {
    backgroundColor: theme.palette.primary.light,
    borderColor: theme.palette.primary.main,
  },
  '&:active': {
    backgroundColor: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
  },
}));

/** Shared sizing/shape for the two non-digit bottom-row cells (Clear, Backspace) — same
 * footprint as `DigitButton` but muted, so the bottom row reads as one consistent set of
 * three buttons instead of a solid digit next to an empty-looking icon or floating link. */
const mutedCellStyles = (theme: import('@mui/material/styles').Theme): CSSObject => ({
  width: theme.spacing(9),
  height: theme.spacing(9),
  minWidth: theme.spacing(9),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.action.hover,
  color: theme.palette.text.secondary,
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: 'none',
});

export const ClearButton = styled(Button)(({ theme }) => ({
  ...mutedCellStyles(theme),
  padding: 0,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: theme.typography.fontWeightMedium,
  '&:hover': {
    backgroundColor: theme.palette.action.selected,
  },
}));

export const BackspaceButton = styled(IconButton)(({ theme }) => ({
  ...mutedCellStyles(theme),
  margin: 0,
  fontSize: theme.typography.h4.fontSize,
  '&:hover': {
    backgroundColor: theme.palette.action.selected,
  },
}));
