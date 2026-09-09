import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  maxWidth: theme.spacing(60),
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  marginTop: theme.spacing(2),
}));
