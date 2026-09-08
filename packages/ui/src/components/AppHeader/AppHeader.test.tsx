import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { AppHeader } from './AppHeader';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const navItems = [
  { key: 'dashboard', label: 'Dashboard', href: '/' },
  { key: 'team', label: 'Team', href: '/companies/c1/team', isActive: true },
];

describe('AppHeader', () => {
  it('renders the title/logo area', () => {
    renderWithTheme(<AppHeader title="Shift Tracker" />);
    expect(screen.getByText('Shift Tracker')).toBeInTheDocument();
  });

  it('renders each nav item as a link by default', () => {
    renderWithTheme(<AppHeader title="Shift Tracker" navItems={navItems} />);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Team' })).toHaveAttribute('href', '/companies/c1/team');
  });

  it('marks the active nav item with aria-current', () => {
    renderWithTheme(<AppHeader title="Shift Tracker" navItems={navItems} />);
    expect(screen.getByRole('link', { name: 'Team' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('delegates nav item rendering to renderNavItem when provided, for SPA routing', () => {
    const renderNavItem = vi.fn((item: { key: string; label: string }) => (
      <button key={item.key} type="button">
        {item.label}
      </button>
    ));
    renderWithTheme(<AppHeader title="Shift Tracker" navItems={navItems} renderNavItem={renderNavItem} />);
    expect(screen.getByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
    expect(renderNavItem).toHaveBeenCalledTimes(navItems.length);
  });

  it('renders the right-aligned actions slot, e.g. a logout button', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    renderWithTheme(
      <AppHeader
        title="Shift Tracker"
        actions={
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        }
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(onLogout).toHaveBeenCalledOnce();
  });
});
