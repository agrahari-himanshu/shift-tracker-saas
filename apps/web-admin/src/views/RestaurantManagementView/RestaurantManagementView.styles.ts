import { styled } from '@mui/material/styles';
import { DialogContent, Stack } from '@mui/material';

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

export const Content = styled(DialogContent)(({ theme }) => ({
  paddingTop: theme.spacing(1),
}));
