import { styled } from '@mui/material/styles';
import MuiTextField from '@mui/material/TextField';

// The inferred type of styled(MuiTextField) cannot be named without a reference
// to @mui/system, which is not portable. Cast to any to satisfy TypeScript.
// See packages/ui/src/components/TextField/TextField.styles.ts for the same pattern.
export const StyledTextField = styled(MuiTextField)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
})) as any;
