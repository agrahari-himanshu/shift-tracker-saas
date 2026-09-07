import { memo } from 'react';
import { DividerProps as MuiDividerProps } from '@mui/material/Divider';
import { StyledDivider } from './Divider.styles';

export type DividerProps = MuiDividerProps;

export const Divider = memo(function Divider(props: DividerProps) {
  return <StyledDivider {...props} />;
});
