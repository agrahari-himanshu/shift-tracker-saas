import { styled } from '@mui/material/styles';
import { DialogActions, DialogContent, Stack } from '@mui/material';

export const Content = styled(DialogContent)(({ theme }) => ({
  paddingTop: theme.spacing(1),
}));

export const Actions = styled(DialogActions)(({ theme }) => ({
  padding: theme.spacing(2),
}));

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  paddingTop: theme.spacing(1),
}));
