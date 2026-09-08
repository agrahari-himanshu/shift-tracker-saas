import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

export const Fields = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

export const HelperNote = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: theme.typography.caption.fontSize,
  marginTop: theme.spacing(-1),
}));

export const Actions = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),
}));
