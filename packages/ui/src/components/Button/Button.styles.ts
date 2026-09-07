import { styled } from '@mui/material/styles';
import MuiButton from '@mui/material/Button';

export const StyledButton = styled(MuiButton)(({ theme }) => ({
  position: 'relative',
  '&.btn-loading': {
    color: 'transparent',
  },
  '&.btn-loading::after': {
    content: '""',
    position: 'absolute',
    width: '16px',
    height: '16px',
    borderRadius: '50%',
    border: '2px solid transparent',
    animation: 'btn-spin 0.7s linear infinite',
    top: '50%',
    left: '50%',
    marginTop: '-8px',
    marginLeft: '-8px',
  },
  '@keyframes btn-spin': {
    to: {
      transform: 'rotate(360deg)',
    },
  },
}));
