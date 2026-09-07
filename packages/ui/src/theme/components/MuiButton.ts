import { marineColors } from '../palette';

export const MuiButton = {
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontSize: '14px',
      fontWeight: 600,
      textTransform: 'none',
      minHeight: '40px',
      padding: '0 16px',
      minWidth: '80px',
      borderRadius: '100px',
      boxShadow: 'none',
      '&:hover': { boxShadow: 'none' },
      '&.Mui-disabled': { opacity: 0.4 },
    },
    containedPrimary: {
      backgroundColor: marineColors.primary,
      color: marineColors.white,
      '&:hover': { backgroundColor: marineColors.primaryHover },
    },
    outlinedPrimary: {
      borderColor: marineColors.primary,
      color: marineColors.primary,
      '&:hover': { backgroundColor: marineColors.primaryTint },
    },
    containedError: {
      backgroundColor: marineColors.error,
      color: marineColors.white,
      '&:hover': { backgroundColor: marineColors.errorHover },
    },
    textPrimary: {
      color: marineColors.primary,
      '&:hover': { color: marineColors.primaryHover },
    },
  },
  defaultProps: {
    disableRipple: true,
  },
};
