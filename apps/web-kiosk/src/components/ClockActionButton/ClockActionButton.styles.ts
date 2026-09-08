import { styled } from '@mui/material/styles';
import { Button } from '@shift-tracker/ui';

export const Root = styled(Button)(({ theme }) => ({
  minWidth: theme.spacing(24),
  minHeight: theme.spacing(8),
  fontSize: theme.typography.h6.fontSize,
}));
