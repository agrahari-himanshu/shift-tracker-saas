import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
})) as any;

export const Labels = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
})) as any;
