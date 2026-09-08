import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { AppShell } from './AppShell';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('AppShell', () => {
  it('renders children in the main content area', () => {
    renderWithTheme(
      <AppShell>
        <div>Page content</div>
      </AppShell>,
    );
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });

  it('renders no header landmark when the header prop is omitted', () => {
    renderWithTheme(
      <AppShell>
        <div>Page content</div>
      </AppShell>,
    );
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('renders the header slot above the main content when provided', () => {
    renderWithTheme(
      <AppShell header={<div role="banner">App header</div>}>
        <div>Page content</div>
      </AppShell>,
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByText('App header')).toBeInTheDocument();
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });
});
