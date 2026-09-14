import { styled } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

// Marine Design System — "Rentals Navigation Bar" (marine-design-system.md
// §Templates → Rentals Navigation Bar, `.global-nav`): 50px fixed-height top
// bar, white background, single-pixel divider border, brand left / links
// center / actions right.
export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(3),
  height: 50,
  padding: theme.spacing(0, 3),
  backgroundColor: theme.palette.background.paper,
  borderBottom: `1px solid ${theme.palette.divider}`,
})) as any;

// `.nav-brand`: 15px / 700, black. The project's typography scale (theme/typography.ts)
// has no dedicated 15px step, so this reuses the nearest existing token
// (`h6.fontSize`, 14px) rather than introducing a one-off pixel value.
export const TitleArea = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightBold,
  fontSize: theme.typography.h6.fontSize,
  color: theme.palette.text.primary,
  whiteSpace: 'nowrap',
})) as any;

export const TitleGroup = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(1),
})) as any;

// `.nav-links`: flex row, 4px gap between items.
export const Nav = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  flex: 1,
  justifyContent: 'center',
})) as any;

// `.nav-link` (+ active treatment borrowed from `.web-tab.active`, the DS's
// only documented "active nav item in a horizontal bar" pattern): full-height
// pill hover state via `--light-gray`, active item gets primary-colored text
// and a bottom accent border instead of a background fill so it reads
// distinctly from the plain :hover state.
//
// Built on `Box` (not a raw `styled('a')`) so callers can swap the rendered
// element via MUI's `component` prop — e.g. `<NavLinkItem component={Link}
// to={...}>` for a router-aware nav item in a View's `renderNavItem`
// override (frontend TDD §3's router-agnostic pure component + View-level
// composition) — while still defaulting to a plain anchor here.
export const NavLinkItem = styled(Box, {
  shouldForwardProp: (prop) => prop !== '$isActive',
})<{ $isActive?: boolean }>(({ theme, $isActive }) => ({
  height: 50,
  display: 'flex',
  alignItems: 'center',
  padding: theme.spacing(0, 1.5),
  textDecoration: 'none',
  fontSize: theme.typography.body2.fontSize,
  fontWeight: $isActive ? theme.typography.fontWeightBold : theme.typography.fontWeightMedium,
  color: $isActive ? theme.palette.primary.main : theme.palette.text.primary,
  borderBottom: $isActive ? `3px solid ${theme.palette.primary.main}` : `3px solid transparent`,
  boxSizing: 'border-box',
  whiteSpace: 'nowrap',
  '&:hover': {
    backgroundColor: theme.palette.background.default,
  },
})) as any;

export const ActionsArea = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(1),
  height: 50,
  paddingLeft: theme.spacing(1.5),
  marginLeft: theme.spacing(1),
  borderLeft: `1px solid ${theme.palette.divider}`,
})) as any;
