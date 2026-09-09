import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  padding: theme.spacing(3),
}));

export const Header = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: theme.spacing(1),
}));

export const Toolbar = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  flexWrap: 'wrap',
}));
