import { marineColors } from '../palette';

export const MuiOutlinedInput = {
  styleOverrides: {
    root: {
      fontFamily: "'Maven Pro', sans-serif",
      fontSize: '14px',
      borderRadius: '8px',
      '& .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.midGray,
      },
      '&:hover .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.midGray,
      },
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.primary,
        borderWidth: '1px',
        boxShadow: '0 0 0 3px rgba(30,98,134,0.12)',
      },
      '&.Mui-error .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.error,
      },
      '&.Mui-disabled .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.midGray,
      },
      '&.Mui-disabled': {
        backgroundColor: marineColors.lightGray,
      },
      '&.has-value .MuiOutlinedInput-notchedOutline': {
        borderColor: marineColors.darkGray,
      },
    },
    input: {
      padding: '8px 12px',
      lineHeight: '1.4375em',
      color: marineColors.black,
      '&::placeholder': {
        color: marineColors.darkGray,
        opacity: 1,
      },
    },
  },
};
