import { styled } from '@mui/material/styles';
import MuiFormControl from '@mui/material/FormControl';

export const StyledFormControl = styled(MuiFormControl)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
}));
