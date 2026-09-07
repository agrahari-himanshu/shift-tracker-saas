import { ReactNode, memo } from 'react';
import { Root, MainContent } from './AppShell.styles';

export interface AppShellProps {
  children: ReactNode;
}

export const AppShell = memo(function AppShell({ children }: AppShellProps) {
  return (
    <Root>
      <MainContent>{children}</MainContent>
    </Root>
  );
});
