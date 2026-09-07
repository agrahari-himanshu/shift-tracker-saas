import { styled } from '@mui/material/styles';
import MuiCircularProgress from '@mui/material/CircularProgress';
import MuiStack from '@mui/material/Stack';

export const LoaderRoot = styled(MuiStack)({
  alignItems: 'center',
  gap: '8px',
});

export const StyledCircularProgress = styled(MuiCircularProgress)(({ theme }) => ({
  color: theme.palette.primary.main,
}));

export const LOADER_SIZE_PX = {
  small: 16,
  medium: 24,
  large: 40,
} as const;
