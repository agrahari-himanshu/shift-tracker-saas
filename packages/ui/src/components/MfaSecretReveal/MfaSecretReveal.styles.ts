import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
})) as any;

export const CopyRow = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(1),
})) as any;

export const SecretText = styled(Typography)(({ theme }) => ({
  fontFamily: 'monospace',
  fontWeight: theme.typography.fontWeightMedium,
  letterSpacing: theme.spacing(0.25),
  backgroundColor: theme.palette.background.default,
  padding: theme.spacing(0.5, 1),
  borderRadius: theme.shape.borderRadius,
})) as any;
