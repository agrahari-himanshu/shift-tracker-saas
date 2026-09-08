import { Components, Theme } from '@mui/material/styles';

export const MuiChip: Components<Theme>['MuiChip'] = {
  styleOverrides: {
    root: {
      fontWeight: 600,
      borderRadius: '100px',
      // MUI's Chip does not expose a `disableRipple` prop (unlike Checkbox/Switch),
      // so the Design System's no-ripple requirement is met by suppressing the
      // TouchRipple that ButtonBase renders for clickable chips.
      '& .MuiTouchRipple-root': {
        display: 'none',
      },
    },
  },
};
