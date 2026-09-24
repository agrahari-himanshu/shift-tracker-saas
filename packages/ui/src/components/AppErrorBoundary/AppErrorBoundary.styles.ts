import { styled } from '@mui/material/styles';
import { Box, Stack } from '@mui/material';

// Same "can't name the inferred styled() type without @mui/system" situation
// as EmptyState.styles.ts / TextField.styles.ts — cast to any.
export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '100vh',
  padding: theme.spacing(4),
  backgroundColor: theme.palette.background.default,
})) as any;

export const Content = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  textAlign: 'center',
  gap: theme.spacing(2),
  maxWidth: 480,
  padding: theme.spacing(4),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.background.paper,
  boxShadow: theme.shadows[1],
})) as any;
