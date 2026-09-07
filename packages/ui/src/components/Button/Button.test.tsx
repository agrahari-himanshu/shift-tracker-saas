import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Button } from './Button';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Button', () => {
  it('renders with label', () => {
    renderWithTheme(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(<Button onClick={handleClick}>Click me</Button>);
    await user.click(screen.getByText('Click me'));
    expect(handleClick).toHaveBeenCalledOnce();
  });

  it('is disabled when isLoading is true', () => {
    renderWithTheme(<Button isLoading={true}>Loading</Button>);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('shows loading spinner when isLoading is true', () => {
    renderWithTheme(<Button isLoading={true}>Loading</Button>);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(<Button disabled>Disabled</Button>);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('renders all variants', () => {
    const { rerender } = renderWithTheme(<Button variant="contained">Primary</Button>);
    expect(screen.getByRole('button')).toHaveClass('MuiButton-containedPrimary');

    rerender(
      <ThemeProvider theme={theme}>
        <Button variant="outlined">Secondary</Button>
      </ThemeProvider>
    );
    expect(screen.getByRole('button')).toHaveClass('MuiButton-outlinedPrimary');

    rerender(
      <ThemeProvider theme={theme}>
        <Button variant="text">Text</Button>
      </ThemeProvider>
    );
    expect(screen.getByRole('button')).toHaveClass('MuiButton-textPrimary');
  });

  it('renders error variant', () => {
    renderWithTheme(<Button color="error">Delete</Button>);
    expect(screen.getByRole('button')).toHaveClass('MuiButton-containedError');
  });
});
