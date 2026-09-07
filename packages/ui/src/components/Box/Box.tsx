import { memo } from 'react';
import { BoxProps as MuiBoxProps } from '@mui/material/Box';
import { StyledBox } from './Box.styles';

export interface BoxProps extends MuiBoxProps {}

export const Box = memo(function Box({ ...props }: BoxProps) {
  return <StyledBox {...props} />;
});
