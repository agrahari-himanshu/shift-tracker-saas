import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

export const Header = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(1),
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  gap: theme.spacing(1),
}));
