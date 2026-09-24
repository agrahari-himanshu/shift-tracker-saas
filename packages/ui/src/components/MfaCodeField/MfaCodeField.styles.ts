import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
  alignItems: 'flex-start',
})) as any;
