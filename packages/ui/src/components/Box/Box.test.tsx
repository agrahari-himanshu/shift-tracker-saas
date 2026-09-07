import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Box } from './Box';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Box', () => {
  it('renders children', () => {
    renderWithTheme(<Box>Box content</Box>);
    expect(screen.getByText('Box content')).toBeInTheDocument();
  });

  it('applies padding prop correctly', () => {
    renderWithTheme(<Box padding={2}>Padded box</Box>);
    const box = screen.getByText('Padded box');
    expect(box).toBeInTheDocument();
    // MUI converts padding={2} to '16px' (theme.spacing(2))
    const styles = window.getComputedStyle(box.closest('[class*="MuiBox"]') || box);
    expect(styles.padding).toBe('16px');
  });
});
