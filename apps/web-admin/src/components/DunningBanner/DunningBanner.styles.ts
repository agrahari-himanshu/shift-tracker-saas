import { styled } from '@mui/material/styles';
import { Stack, Link } from '@mui/material';

export const Root = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  padding: theme.spacing(1.5, 3),
  backgroundColor: theme.palette.warning.light,
  color: theme.palette.warning.contrastText,
}));

// `as any` matches the pattern already used for `NavLinkItem` (packages/ui's
// AppHeader.styles.ts): `styled()` collapses MUI's polymorphic `component` prop
// typing, so callers passing `component={RouterLink} to="..."` need the cast.
export const BannerLink = styled(Link)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightMedium,
  color: theme.palette.warning.contrastText,
  whiteSpace: 'nowrap',
})) as any;
