import { styled } from '@mui/material/styles';
import { Box, Typography } from '@mui/material';

export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(1),
})) as any;

export const WelcomeText = styled(Typography)(({ theme }) => ({
  marginBottom: theme.spacing(2),
  color: theme.palette.text.secondary,
})) as any;

// Marine Design System — "Card Grid" (marine-design-system.md §Organisms →
// Card Grid): 1 column mobile (`<=640px`), 2 columns tablet (`641-1024px`),
// 3 columns desktop (`>=1025px`); 16px gap in both directions.
export const CardGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: '1fr',
  gap: theme.spacing(2),
  width: '100%',
  [theme.breakpoints.up(641)]: {
    gridTemplateColumns: 'repeat(2, 1fr)',
  },
  [theme.breakpoints.up(1025)]: {
    gridTemplateColumns: 'repeat(3, 1fr)',
  },
})) as any;

export const CardSlot = styled(Box)(() => ({
  width: '100%',
})) as any;
