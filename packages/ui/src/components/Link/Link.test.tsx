import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Link } from './Link';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Link', () => {
  it('renders with href and has link role', () => {
    renderWithTheme(<Link href="https://example.com">Click here</Link>);
    const link = screen.getByRole('link');
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', 'https://example.com');
  });

  it('calls onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(
      <Link href="#" onClick={handleClick}>
        Click me
      </Link>
    );
    await user.click(screen.getByRole('link'));
    expect(handleClick).toHaveBeenCalledOnce();
  });
});
