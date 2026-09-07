import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import { theme } from '../../theme';
import { IconButton } from './IconButton';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('IconButton', () => {
  it('renders with accessible name from aria-label', () => {
    renderWithTheme(<IconButton aria-label="Close">
      <CloseIcon />
    </IconButton>);
    expect(screen.getByLabelText('Close')).toBeInTheDocument();
  });

  it('calls onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    renderWithTheme(
      <IconButton aria-label="Close" onClick={handleClick}>
        <CloseIcon />
      </IconButton>
    );
    await user.click(screen.getByLabelText('Close'));
    expect(handleClick).toHaveBeenCalledOnce();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(
      <IconButton aria-label="Close" disabled>
        <CloseIcon />
      </IconButton>
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });
});
