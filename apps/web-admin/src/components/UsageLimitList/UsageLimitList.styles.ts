import { styled } from '@mui/material/styles';
import { Box, Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
}));

export const Row = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

export const BarTrack = styled(Box)(({ theme }) => ({
  width: '100%',
  height: theme.spacing(1),
  borderRadius: theme.spacing(0.5),
  backgroundColor: theme.palette.action.hover,
  overflow: 'hidden',
}));

export interface BarProps {
  $percent: number;
  $isOverLimit: boolean;
}

export const Bar = styled(Box, {
  shouldForwardProp: (prop) => prop !== '$percent' && prop !== '$isOverLimit',
})<BarProps>(({ theme, $percent, $isOverLimit }) => ({
  height: '100%',
  width: `${$percent}%`,
  borderRadius: theme.spacing(0.5),
  backgroundColor: $isOverLimit ? theme.palette.error.main : theme.palette.primary.main,
  transition: theme.transitions.create('width'),
}));
