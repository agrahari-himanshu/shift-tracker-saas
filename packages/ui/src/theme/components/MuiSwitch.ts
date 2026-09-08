import { Components, Theme } from '@mui/material/styles';
import { marineColors } from '../palette';

export const MuiSwitch: Components<Theme>['MuiSwitch'] = {
  defaultProps: {
    disableRipple: true,
  },
  styleOverrides: {
    root: {
      width: 38,
      height: 22,
      padding: 0,
    },
    switchBase: {
      padding: 3,
      '&.Mui-checked': {
        transform: 'translateX(16px)',
        color: marineColors.white,
        '& + .MuiSwitch-track': {
          backgroundColor: marineColors.primary,
          opacity: 1,
          border: 0,
        },
      },
      '&.Mui-checked.Mui-error': {
        '& + .MuiSwitch-track': {
          backgroundColor: marineColors.error,
        },
      },
      '&.Mui-disabled': {
        opacity: 0.5,
      },
    },
    thumb: {
      width: 16,
      height: 16,
      boxShadow: 'none',
    },
    track: {
      borderRadius: 100,
      backgroundColor: marineColors.midGray,
      opacity: 1,
    },
  },
};

/**
 * Switch-specific FormControlLabel styling. The Design System specifies a 12px
 * control-to-label gap for Switch, whereas Checkbox uses 8px (see MuiCheckbox.ts).
 *
 * MUI's theme has a single `MuiFormControlLabel` slot shared by both controls, so
 * this cannot be registered as its own theme key. It is instead applied by the
 * Switch component's own styled wrapper (see components/Switch/Switch.styles.ts),
 * which overrides the 8px theme default.
 */
export const MuiFormControlLabelSwitch = {
  styleOverrides: {
    root: {
      gap: '12px',
    },
  },
};
