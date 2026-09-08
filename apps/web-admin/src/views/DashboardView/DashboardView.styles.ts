import { styled } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

export const Root = styled(Box)(({ theme }) => ({
  padding: theme.spacing(3),
})) as any;

export const WelcomeText = styled(Typography)(({ theme }) => ({
  marginBottom: theme.spacing(3),
  color: theme.palette.text.secondary,
})) as any;

export const CardGrid = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacing(2),
})) as any;

export const CardSlot = styled(Box)(() => ({
  minWidth: 280,
  flex: '1 1 280px',
})) as any;
