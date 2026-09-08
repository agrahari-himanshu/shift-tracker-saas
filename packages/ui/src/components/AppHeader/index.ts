export { AppHeader } from './AppHeader';
export type { AppHeaderProps, AppHeaderNavItem } from './AppHeader';
// Exported so a View's `renderNavItem` override (composing the app's own
// router `Link`) can reuse the exact same visual treatment as the default
// anchor-tag rendering — see AppHeader.tsx's `renderNavItem` doc comment.
export { NavLinkItem } from './AppHeader.styles';
