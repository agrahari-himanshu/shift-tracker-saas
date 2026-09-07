import { memo } from 'react';
import { LinkProps as MuiLinkProps } from '@mui/material/Link';
import { StyledLink } from './Link.styles';

export interface LinkProps extends MuiLinkProps {}

export const Link = memo(function Link(props: LinkProps) {
  return <StyledLink underline="hover" {...props} />;
});
