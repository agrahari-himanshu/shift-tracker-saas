import { ReactNode, memo } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { IconButton } from '../IconButton';
import { ActionsArea, Nav, NavLinkItem, Root, TitleArea, TitleGroup } from './AppHeader.styles';

export interface AppHeaderNavItem {
  key: string;
  label: string;
  href: string;
  isActive?: boolean;
}

export interface AppHeaderProps {
  /** Logo/title area, left-aligned. */
  title: ReactNode;
  /** Horizontal nav links, rendered in order. */
  navItems?: AppHeaderNavItem[];
  /**
   * Override for how a nav item renders — apps compose this with their own
   * router's Link component (e.g. react-router's `NavLink`) so this stays a
   * pure, router-agnostic component (frontend TDD §3). Defaults to a plain
   * anchor tag when omitted.
   */
  renderNavItem?: (item: AppHeaderNavItem) => ReactNode;
  /** Right-aligned user/account area — e.g. a user menu and logout button. */
  actions?: ReactNode;
  /**
   * When provided, renders a back button left of the title. Router-agnostic:
   * the View layer decides both whether to show it (e.g. not on the app's
   * root route) and what "back" means (`navigate(-1)`).
   */
  onBack?: () => void;
}

/**
 * Pure, reusable header/nav presentational piece (frontend TDD §5) — no
 * context reads, no data fetching. Apps compose it with their own routes and
 * auth data at the View layer (e.g. `AdminShellView`), passing `navItems`
 * built from route/membership state and `actions` built from `useAuth()`.
 */
export const AppHeader = memo(function AppHeader({
  title,
  navItems = [],
  renderNavItem,
  actions,
  onBack,
}: AppHeaderProps) {
  return (
    <Root component="header">
      <TitleGroup>
        {onBack ? (
          <IconButton aria-label="Back" size="small" onClick={onBack}>
            <ArrowBackIcon fontSize="small" />
          </IconButton>
        ) : null}
        <TitleArea component="div">{title}</TitleArea>
      </TitleGroup>
      <Nav component="nav" aria-label="Main navigation">
        {navItems.map((item) =>
          renderNavItem ? (
            renderNavItem(item)
          ) : (
            <NavLinkItem
              key={item.key}
              component="a"
              href={item.href}
              $isActive={item.isActive}
              aria-current={item.isActive ? 'page' : undefined}
            >
              {item.label}
            </NavLinkItem>
          ),
        )}
      </Nav>
      <ActionsArea>{actions}</ActionsArea>
    </Root>
  );
});
