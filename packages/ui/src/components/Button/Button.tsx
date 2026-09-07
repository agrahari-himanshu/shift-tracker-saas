import React, { ReactNode } from 'react';
import MuiButton, { ButtonProps as MuiButtonProps } from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { StyledButton } from './Button.styles';

export interface ButtonProps extends MuiButtonProps {
  isLoading?: boolean;
  children: ReactNode;
}

export const Button = React.memo(function Button({
  isLoading = false,
  disabled = false,
  children,
  variant = 'contained',
  color = 'primary',
  ...props
}: ButtonProps) {
  return (
    <StyledButton
      variant={variant}
      color={color}
      disabled={disabled || isLoading}
      className={isLoading ? 'btn-loading' : undefined}
      {...props}
    >
      {isLoading ? <CircularProgress size={16} color="inherit" /> : children}
    </StyledButton>
  );
});
