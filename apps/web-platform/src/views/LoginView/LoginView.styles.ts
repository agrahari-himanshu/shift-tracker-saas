import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  maxWidth: 400,
  margin: '0 auto',
  padding: theme.spacing(4),
})) as any;
