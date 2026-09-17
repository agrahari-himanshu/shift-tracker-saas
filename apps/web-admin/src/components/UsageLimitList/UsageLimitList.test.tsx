import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { UsageLimitList, type UsageLimitItem } from './UsageLimitList';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('UsageLimitList', () => {
  it('renders a "used / limit" line for a bounded item', () => {
    const items: UsageLimitItem[] = [{ key: 'restaurants', label: 'Restaurants', used: 2, limit: 5 }];
    renderWithTheme(<UsageLimitList items={items} />);
    expect(screen.getByText('Restaurants: 2 / 5')).toBeInTheDocument();
  });

  it('renders "(unlimited)" with no progress bar for a null-limit item', () => {
    const items: UsageLimitItem[] = [{ key: 'staff', label: 'Staff', used: 10, limit: null }];
    const { container } = renderWithTheme(<UsageLimitList items={items} />);
    expect(screen.getByText('Staff: 10 (unlimited)')).toBeInTheDocument();
    // No bar track should be rendered for an unlimited item.
    expect(container.querySelectorAll('[class*="BarTrack"]').length).toBe(0);
  });

  it('renders one row per item', () => {
    const items: UsageLimitItem[] = [
      { key: 'restaurants', label: 'Restaurants', used: 2, limit: 5 },
      { key: 'staff', label: 'Staff', used: 10, limit: null },
    ];
    renderWithTheme(<UsageLimitList items={items} />);
    expect(screen.getByText('Restaurants: 2 / 5')).toBeInTheDocument();
    expect(screen.getByText('Staff: 10 (unlimited)')).toBeInTheDocument();
  });
});
