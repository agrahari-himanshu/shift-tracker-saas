import { Components, Theme } from '@mui/material/styles';

export const MuiTooltip: Components<Theme>['MuiTooltip'] = {
  defaultProps: {
    arrow: true,
    placement: 'top',
  },
  styleOverrides: {
    tooltip: {
      backgroundColor: 'rgba(35,35,35,0.85)',
      color: '#fff',
      fontSize: '12px',
      fontWeight: 500,
      borderRadius: '4px',
      padding: '6px 10px',
      maxWidth: 220,
    },
    arrow: {
      color: 'rgba(35,35,35,0.85)',
    },
  },
};
