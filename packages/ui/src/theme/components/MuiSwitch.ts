import { Components, Theme } from '@mui/material/styles';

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
        color: '#fff',
        '& + .MuiSwitch-track': {
          backgroundColor: '#1E6286', // --primary
          opacity: 1,
          border: 0,
        },
      },
      '&.Mui-checked.Mui-error': {
        '& + .MuiSwitch-track': {
          backgroundColor: '#FF6060', // --error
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
      backgroundColor: '#C1C3C4', // --mid-gray
      opacity: 1,
    },
  },
};
