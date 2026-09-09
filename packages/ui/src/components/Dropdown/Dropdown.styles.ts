import { styled } from '@mui/material/styles';
import MuiFormControl from '@mui/material/FormControl';

// The inferred type of styled(MuiFormControl) cannot be named without a reference
// to @mui/system, which is not portable. Cast to any to satisfy TypeScript.
// See packages/ui/src/components/TextField/TextField.styles.ts for the same pattern.
export const StyledFormControl = styled(MuiFormControl)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
})) as any;
