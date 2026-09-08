import { styled } from '@mui/material/styles';
import { ButtonBase, Stack, Typography } from '@mui/material';

export const Root = styled(ButtonBase)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: theme.spacing(1),
  padding: theme.spacing(2),
  minWidth: theme.spacing(14),
  minHeight: theme.spacing(14),
  borderRadius: theme.shape.borderRadius,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
}));

export const Avatar = styled(Stack)(({ theme }) => ({
  width: theme.spacing(7),
  height: theme.spacing(7),
  borderRadius: '50%',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: theme.palette.primary.light,
  color: theme.palette.primary.contrastText,
}));

export const Name = styled(Typography)({
  textAlign: 'center',
});
