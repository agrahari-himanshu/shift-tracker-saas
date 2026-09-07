import { memo } from 'react';
import Typography from '@mui/material/Typography';
import { LoaderRoot, StyledCircularProgress, LOADER_SIZE_PX } from './Loader.styles';

export interface LoaderProps {
  size?: 'small' | 'medium' | 'large';
  label?: string;
}

export const Loader = memo(function Loader({ size = 'medium', label }: LoaderProps) {
  return (
    <LoaderRoot direction="row">
      <StyledCircularProgress size={LOADER_SIZE_PX[size]} />
      {label ? <Typography variant="body2">{label}</Typography> : null}
    </LoaderRoot>
  );
});
