import { styled } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

export const Root = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(3),
  padding: theme.spacing(1.5, 3),
  backgroundColor: theme.palette.background.paper,
  borderBottom: `1px solid ${theme.palette.divider}`,
})) as any;

export const TitleArea = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightMedium,
  fontSize: theme.typography.h6.fontSize,
  color: theme.palette.text.primary,
  whiteSpace: 'nowrap',
})) as any;

export const Nav = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(3),
  flex: 1,
})) as any;

export const NavLinkItem = styled('a', {
  shouldForwardProp: (prop) => prop !== '$isActive',
})<{ $isActive?: boolean }>(({ theme, $isActive }) => ({
  textDecoration: 'none',
  fontSize: theme.typography.body2.fontSize,
  fontWeight: $isActive ? theme.typography.fontWeightMedium : theme.typography.fontWeightRegular,
  color: $isActive ? theme.palette.primary.main : theme.palette.text.secondary,
  '&:hover': {
    color: theme.palette.primary.main,
  },
})) as any;

export const ActionsArea = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(2),
})) as any;
