import { styled } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

// Marine Design System "surface" card treatment: soft elevation via a border +
// background tint rather than a raw box-shadow value, so tokens stay themeable.
export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(1),
  padding: theme.spacing(2),
  borderRadius: theme.shape.borderRadius,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  minWidth: theme.spacing(20),
})) as any;

export const LabelRow = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(1),
})) as any;

export const ValueText = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightBold,
  fontSize: theme.typography.h4.fontSize,
  color: theme.palette.text.primary,
})) as any;

export const LabelText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
})) as any;
