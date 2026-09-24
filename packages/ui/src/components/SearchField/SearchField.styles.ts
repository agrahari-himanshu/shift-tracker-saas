import { styled } from '@mui/material/styles';
import MuiTextField from '@mui/material/TextField';

export const StyledSearchField = styled(MuiTextField)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
})) as any;
