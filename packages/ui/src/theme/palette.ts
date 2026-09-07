export const marineColors = {
  primary: '#1E6286',
  primaryHover: '#397595',
  primaryTint: '#EAF8FF',
  error: '#FF6060',
  errorHover: '#E05555',
  black: '#232323',
  midGray: '#C1C3C4',
  darkGray: '#687277',
  lightGray: '#F9F9F9',
  white: '#FFFFFF',
};

export const palette = {
  primary: {
    main: marineColors.primary,
    light: marineColors.primaryTint,
    dark: marineColors.primaryHover,
    contrastText: marineColors.white,
  },
  error: {
    main: marineColors.error,
    light: '#FFB3B3',
    dark: marineColors.errorHover,
    contrastText: marineColors.white,
  },
  background: {
    default: marineColors.white,
    paper: marineColors.white,
  },
  text: {
    primary: marineColors.black,
    secondary: marineColors.darkGray,
  },
  divider: marineColors.midGray,
  action: {
    disabled: marineColors.darkGray,
    disabledBackground: marineColors.lightGray,
  },
};
