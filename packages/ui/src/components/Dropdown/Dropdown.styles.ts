import { styled } from '@mui/material/styles';
import MuiFormControl from '@mui/material/FormControl';
import MuiInputLabel from '@mui/material/InputLabel';

// The inferred type of styled(MuiFormControl) cannot be named without a reference
// to @mui/system, which is not portable. Cast to any to satisfy TypeScript.
// See packages/ui/src/components/TextField/TextField.styles.ts for the same pattern.
export const StyledFormControl = styled(MuiFormControl)(({ theme }) => ({
  width: '100%',
  marginBottom: theme.spacing(1),
})) as any;

// MUI's `InputLabel` only picks up `position: absolute` (what lets it sit inside the
// outlined border's notch instead of in normal document flow) when its own `useFormControl()`
// context read comes back truthy. In this manual `FormControl` + `InputLabel` + `Select`
// composition that context read comes back falsy even though `InputLabel` is a direct child of
// `StyledFormControl`, so the label was rendering `position: relative` — pushed above the box
// instead of overlaying its border — while every other (transform-driven) part of its notch
// positioning still worked. Same "distrust implicit FormControl context" fix as `shrink`/
// `notched` below: force it explicitly rather than depend on context that isn't reaching here.
export const StyledInputLabel = styled(MuiInputLabel)({
  position: 'absolute',
  left: 0,
  top: 0,
}) as any;
