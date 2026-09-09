import { styled } from '@mui/material/styles';
import MuiToggleButtonGroup from '@mui/material/ToggleButtonGroup';

export const StyledToggleButtonGroup = styled(MuiToggleButtonGroup)(({ theme }) => ({
  marginBottom: theme.spacing(1),
})) as any;
