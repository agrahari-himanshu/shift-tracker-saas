import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ShiftSourceBadge } from './ShiftSourceBadge';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ShiftSourceBadge', () => {
  it('renders "Manual" for source=MANUAL', () => {
    renderWithTheme(<ShiftSourceBadge source="MANUAL" />);
    expect(screen.getByText('Manual')).toBeInTheDocument();
  });

  it('renders "AI generated" for source=AI_GENERATED', () => {
    renderWithTheme(<ShiftSourceBadge source="AI_GENERATED" />);
    expect(screen.getByText('AI generated')).toBeInTheDocument();
  });
});
