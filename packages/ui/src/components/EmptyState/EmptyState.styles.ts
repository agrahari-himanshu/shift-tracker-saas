import { styled } from '@mui/material/styles';
import { Stack } from '@mui/material';

// The inferred type of styled(Stack) cannot be named without a reference
// to @mui/system, which is not portable. Cast to any to satisfy TypeScript.
// See packages/ui/src/components/TextField/TextField.styles.ts for the same pattern.
export const Root = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  gap: theme.spacing(1),
  padding: theme.spacing(6, 2),
  color: theme.palette.text.secondary,
})) as any;
