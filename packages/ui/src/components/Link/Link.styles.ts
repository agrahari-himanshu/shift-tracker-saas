import { styled } from '@mui/material/styles';
import MuiLink from '@mui/material/Link';

export const StyledLink = styled(MuiLink)(({ theme }) => ({
  color: theme.palette.primary.main,
  textDecorationColor: theme.palette.primary.main,
  cursor: 'pointer',
  '&:hover': {
    color: theme.palette.primary.dark,
  },
})) as typeof MuiLink;
