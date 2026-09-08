import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const RowActions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
}));
