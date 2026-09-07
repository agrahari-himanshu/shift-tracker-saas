import { Components, Theme } from '@mui/material/styles';
import { marineColors } from '../palette';

export const MuiIconButton: Components<Theme>['MuiIconButton'] = {
  styleOverrides: {
    root: {
      color: marineColors.darkGray,
      '&:hover': {
        backgroundColor: marineColors.primaryTint,
        color: marineColors.primary,
      },
    },
  },
};
