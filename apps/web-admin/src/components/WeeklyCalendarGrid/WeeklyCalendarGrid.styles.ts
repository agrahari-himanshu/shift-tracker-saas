import { styled } from '@mui/material/styles';
import { Box, Stack } from '@mui/material';

export const Grid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: `${theme.spacing(20)} repeat(7, 1fr)`,
  gap: theme.spacing(1),
}));

export const HeaderCell = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1),
  fontWeight: theme.typography.fontWeightMedium,
}));

export const StaffCell = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1),
  display: 'flex',
  alignItems: 'center',
}));

export const SlotCell = styled(Stack)(({ theme }) => ({
  minHeight: theme.spacing(8),
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.5),
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
}));
