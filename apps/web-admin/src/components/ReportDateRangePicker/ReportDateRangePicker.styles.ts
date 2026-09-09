import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'flex-start',
  gap: theme.spacing(2),
  flexWrap: 'wrap',
}));

export const FieldSlot = styled(Stack)(({ theme }) => ({
  minWidth: theme.spacing(25),
}));
