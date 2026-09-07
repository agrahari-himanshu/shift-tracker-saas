import { styled } from '@mui/material/styles';
import { DialogActions, DialogContent } from '@mui/material';

export const Actions = styled(DialogActions)(({ theme }) => ({
  padding: theme.spacing(2),
})) as any;

export const Content = styled(DialogContent)(({ theme }) => ({
  paddingTop: theme.spacing(1),
})) as any;
