export const marineColors = {
  primary: '#1E6286',
  primaryHover: '#397595',
  primaryTint: '#EAF8FF',
  error: '#FF6060',
  errorHover: '#E05555',
  errorBg: '#FFF0F0',
  success: '#0DB38C',
  successBg: '#E3FAF3',
  warning: '#EBC207',
  warningBg: '#FDF8E1',
  info: '#1E6286',
  infoBg: '#EAF8FF',
  black: '#232323',
  midGray: '#C1C3C4',
  darkGray: '#687277',
  lightGray: '#F9F9F9',
  divider: '#E3E3E3',
  white: '#FFFFFF',
  // Chip-specific color tokens
  chip: {
    statusNew: { bg: '#FEFCE8', text: '#854D0E' },
    statusStarted: { bg: '#EFF6FF', text: '#1D4ED8' },
    statusHold: { bg: '#FFF7ED', text: '#C2410C' },
    statusReady: { bg: '#ECFDF5', text: '#065F46' },
    statusCancelled: { bg: '#FEF2F2', text: '#991B1B' },
    pillBooked: 'rgba(96,7,102,0.7)',
    pillQueued: 'rgba(163,43,0,0.7)',
    pillOnWater: 'rgba(0,17,201,0.7)',
    pillComplete: '#0DB38C',
    financialPaid: { bg: 'rgba(13,179,140,0.10)', text: '#0DB38C' },
    financialDue: { bg: 'rgba(255,96,96,0.10)' },
    financialUpcoming: { bg: 'rgba(30,98,134,0.10)' },
    financialCredit: { bg: 'rgba(30,98,134,0.10)' },
  },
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
    light: marineColors.errorBg,
    dark: marineColors.errorHover,
    contrastText: marineColors.white,
  },
  success: {
    main: marineColors.success,
    light: marineColors.successBg,
    contrastText: marineColors.white,
  },
  warning: {
    main: marineColors.warning,
    light: marineColors.warningBg,
    contrastText: marineColors.black,
  },
  info: {
    main: marineColors.info,
    light: marineColors.infoBg,
    contrastText: marineColors.white,
  },
  background: {
    default: marineColors.lightGray,
    paper: marineColors.white,
  },
  text: {
    primary: marineColors.black,
    secondary: marineColors.darkGray,
  },
  divider: marineColors.divider,
  action: {
    disabled: marineColors.darkGray,
    disabledBackground: marineColors.lightGray,
  },
};
