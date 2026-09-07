import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Label } from './Label';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Label', () => {
  it('renders label text', () => {
    renderWithTheme(<Label>Email Address</Label>);
    expect(screen.getByText('Email Address')).toBeInTheDocument();
  });

  it('associates with field via htmlFor', () => {
    renderWithTheme(<Label htmlFor="email-input">Email Address</Label>);
    const label = screen.getByText('Email Address');
    expect(label).toHaveAttribute('for', 'email-input');
  });

  it('shows required marker when required is true', () => {
    renderWithTheme(<Label required={true}>Email Address</Label>);
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('does not show required marker by default', () => {
    renderWithTheme(<Label>Email Address</Label>);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});
