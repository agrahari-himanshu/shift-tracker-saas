import { ReactNode, memo } from 'react';
import { Root, HeaderSlot, MainContent } from './AppShell.styles';

export interface AppShellProps {
  children: ReactNode;
  /**
   * App-specific header/nav content (e.g. an `AppHeader`), built at the
   * View layer where context reads belong (frontend TDD §5) — `AppShell`
   * itself stays a pure, context-free component and never reads auth/router
   * state to build this itself.
   */
  header?: ReactNode;
}

export const AppShell = memo(function AppShell({ children, header }: AppShellProps) {
  return (
    <Root>
      {header ? <HeaderSlot>{header}</HeaderSlot> : null}
      <MainContent>{children}</MainContent>
    </Root>
  );
});
