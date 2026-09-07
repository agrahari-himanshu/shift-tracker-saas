import React, { ReactNode } from 'react';
import { Root, MainContent } from './AppShell.styles';

export interface AppShellProps {
  children: ReactNode;
}

export const AppShell = React.memo(function AppShell({ children }: AppShellProps) {
  return (
    <Root>
      <MainContent>{children}</MainContent>
    </Root>
  );
});
