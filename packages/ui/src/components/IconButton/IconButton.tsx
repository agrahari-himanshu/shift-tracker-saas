import { memo } from 'react';
import { IconButtonProps as MuiIconButtonProps } from '@mui/material/IconButton';
import { StyledIconButton } from './IconButton.styles';

export interface IconButtonProps extends Omit<MuiIconButtonProps, 'aria-label'> {
  'aria-label': string;
}

export const IconButton = memo(function IconButton(props: IconButtonProps) {
  return <StyledIconButton {...props} />;
});
