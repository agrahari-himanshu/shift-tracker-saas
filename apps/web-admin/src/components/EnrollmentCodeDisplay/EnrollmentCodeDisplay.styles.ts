import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(1),
  padding: theme.spacing(3),
}));

export const CodeText = styled(Typography)(({ theme }) => ({
  fontSize: theme.typography.h1.fontSize,
  fontWeight: theme.typography.fontWeightBold,
  letterSpacing: theme.spacing(1),
}));

export interface CountdownTextProps {
  $isExpired: boolean;
}

export const CountdownText = styled(Typography, {
  shouldForwardProp: (prop) => prop !== '$isExpired',
})<CountdownTextProps>(({ theme, $isExpired }) => ({
  color: $isExpired ? theme.palette.error.main : theme.palette.text.secondary,
}));
