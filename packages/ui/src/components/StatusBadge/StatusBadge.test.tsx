import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { StatusBadge } from './StatusBadge';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('StatusBadge', () => {
  it('renders the given label', () => {
    renderWithTheme(<StatusBadge label="Active" color="success" />);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('applies the color prop to the underlying chip', () => {
    renderWithTheme(<StatusBadge label="Suspended" color="error" />);
    expect(screen.getByText('Suspended').closest('.MuiChip-root')).toHaveClass('MuiChip-colorError');
  });
});
