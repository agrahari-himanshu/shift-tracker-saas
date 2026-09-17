import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const HourCapAdvisory = styled(Typography)(({ theme }) => ({
  color: theme.palette.warning.main,
}));

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  paddingTop: theme.spacing(1),
  minWidth: theme.spacing(45),
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),
}));
