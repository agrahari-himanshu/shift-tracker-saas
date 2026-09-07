import { styled } from '@mui/material/styles';
import MuiFormLabel from '@mui/material/FormLabel';

export const StyledLabel = styled(MuiFormLabel)(({ theme }) => ({
  fontSize: '13px',
  fontWeight: 500,
  color: theme.palette.text.secondary,
  '&.Mui-focused': {
    color: theme.palette.text.secondary,
  },
})) as typeof MuiFormLabel;

export const RequiredMarker = styled('span')(({ theme }) => ({
  color: theme.palette.error.main,
  marginLeft: '2px',
})) as any;
