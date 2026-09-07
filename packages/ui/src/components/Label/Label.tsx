import { ReactNode, memo } from 'react';
import { StyledLabel, RequiredMarker } from './Label.styles';

export interface LabelProps {
  children: ReactNode;
  htmlFor?: string;
  required?: boolean;
}

export const Label = memo(function Label({ children, htmlFor, required = false }: LabelProps) {
  return (
    <StyledLabel htmlFor={htmlFor}>
      {children}
      {required ? <RequiredMarker>*</RequiredMarker> : null}
    </StyledLabel>
  );
});
