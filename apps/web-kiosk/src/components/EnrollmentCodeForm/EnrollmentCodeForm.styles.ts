import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(2),
  width: '100%',
  maxWidth: theme.spacing(50),
}));

export const ErrorText = styled(Typography)(({ theme }) => ({
  color: theme.palette.error.main,
}));
