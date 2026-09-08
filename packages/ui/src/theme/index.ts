import { createTheme } from '@mui/material/styles';
import { palette } from './palette';
import { typography } from './typography';
import { MuiButton } from './components/MuiButton';
import { MuiOutlinedInput } from './components/MuiOutlinedInput';
import { MuiCheckbox, MuiFormControlLabel } from './components/MuiCheckbox';
import { MuiDivider } from './components/MuiDivider';
import { MuiIconButton } from './components/MuiIconButton';
import { MuiTooltip } from './components/MuiTooltip';
import { MuiSwitch } from './components/MuiSwitch';

export { marineColors } from './palette';

export const theme = createTheme({
  palette,
  typography: {
    ...typography,
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton,
    MuiOutlinedInput,
    MuiCheckbox,
    MuiFormControlLabel,
    MuiDivider,
    MuiIconButton,
    MuiTooltip,
    MuiSwitch,
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: typography.fontFamily,
        },
      },
    },
  },
});
