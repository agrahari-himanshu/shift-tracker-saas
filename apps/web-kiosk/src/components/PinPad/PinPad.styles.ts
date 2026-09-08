import { styled } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(3),
}));

export const Display = styled(Typography)(({ theme }) => ({
  letterSpacing: theme.spacing(1),
  minHeight: theme.spacing(5),
}));

export const Grid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: theme.spacing(2),
}));
