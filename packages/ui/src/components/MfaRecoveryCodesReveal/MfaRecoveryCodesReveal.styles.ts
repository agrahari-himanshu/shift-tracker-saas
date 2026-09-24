import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
})) as any;

export const Warning = styled(Typography)(({ theme }) => ({
  color: theme.palette.warning.main,
  fontWeight: theme.typography.fontWeightMedium,
})) as any;

export const CodeGrid = styled(Stack)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, 1fr)',
  gap: theme.spacing(1),
  backgroundColor: theme.palette.background.default,
  padding: theme.spacing(2),
  borderRadius: theme.shape.borderRadius,
})) as any;

export const CodeText = styled(Typography)(({ theme }) => ({
  fontFamily: 'monospace',
  fontWeight: theme.typography.fontWeightMedium,
  letterSpacing: theme.spacing(0.25),
})) as any;
