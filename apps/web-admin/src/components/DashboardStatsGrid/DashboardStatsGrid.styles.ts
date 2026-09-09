import { styled } from '@mui/material/styles';
import { Box } from '@mui/material';

export const Grid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fit, minmax(${theme.spacing(25)}, 1fr))`,
  gap: theme.spacing(2),
}));
