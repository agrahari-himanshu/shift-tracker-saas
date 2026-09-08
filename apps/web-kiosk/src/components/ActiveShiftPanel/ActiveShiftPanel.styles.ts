import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(1),
  padding: theme.spacing(2),
}));

export const ElapsedText = styled(Typography)(({ theme }) => ({
  fontVariantNumeric: 'tabular-nums',
  fontWeight: theme.typography.fontWeightBold,
}));
