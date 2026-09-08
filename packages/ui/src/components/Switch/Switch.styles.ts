import { styled } from '@mui/material/styles';
import MuiFormControlLabel from '@mui/material/FormControlLabel';
import { MuiFormControlLabelSwitch } from '../../theme/components/MuiSwitch';

export const StyledFormControlLabel = styled(MuiFormControlLabel)(
  MuiFormControlLabelSwitch.styleOverrides.root,
) as typeof MuiFormControlLabel;
