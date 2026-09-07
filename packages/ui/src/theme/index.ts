import { createTheme } from '@mui/material/styles';
import { palette } from './palette';
import { typography } from './typography';
import { MuiButton } from './components/MuiButton';
import { MuiOutlinedInput } from './components/MuiOutlinedInput';
import { MuiCheckbox, MuiFormControlLabel } from './components/MuiCheckbox';
import { MuiDivider } from './components/MuiDivider';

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
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFamily: typography.fontFamily,
        },
      },
    },
  },
});
