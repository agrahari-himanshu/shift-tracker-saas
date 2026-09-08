import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { ActiveShiftPanel } from './ActiveShiftPanel';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('ActiveShiftPanel', () => {
  it('renders the staff name and elapsed label', () => {
    renderWithTheme(<ActiveShiftPanel staffName="Jordan Lee" status="CLOCKED_IN" elapsedLabel="1:12:03" />);
    expect(screen.getByText('Jordan Lee')).toBeInTheDocument();
    expect(screen.getByText('1:12:03')).toBeInTheDocument();
  });

  it('shows a "Clocked In" status badge when clocked in', () => {
    renderWithTheme(<ActiveShiftPanel staffName="Jordan Lee" status="CLOCKED_IN" elapsedLabel="0:05" />);
    expect(screen.getByText(/clocked in/i)).toBeInTheDocument();
  });

  it('shows an "On Break" status badge when on break', () => {
    renderWithTheme(<ActiveShiftPanel staffName="Jordan Lee" status="ON_BREAK" elapsedLabel="0:05" />);
    expect(screen.getByText(/on break/i)).toBeInTheDocument();
  });
});
