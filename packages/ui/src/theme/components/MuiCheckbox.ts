import { marineColors } from '../palette';

export const MuiCheckbox = {
  styleOverrides: {
    root: {
      color: marineColors.darkGray,
      padding: '0px',
      '&.Mui-checked': {
        color: marineColors.primary,
      },
      '&.MuiCheckbox-indeterminate': {
        color: marineColors.primary,
      },
      '&.Mui-disabled': {
        opacity: 0.4,
      },
    },
  },
  defaultProps: {
    size: 'small',
    disableRipple: true,
  },
};

export const MuiFormControlLabel = {
  styleOverrides: {
    root: {
      gap: '8px',
      margin: 0,
    },
    label: {
      fontSize: '14px',
      color: marineColors.black,
    },
  },
};
