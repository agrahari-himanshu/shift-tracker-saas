import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Tooltip } from './Tooltip';
import { Button } from '../Button';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Tooltip', () => {
  it('shows tooltip content on hover', async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <Tooltip title="Helpful hint">
        <Button>Hover me</Button>
      </Tooltip>
    );

    await user.hover(screen.getByText('Hover me'));

    await waitFor(() => {
      expect(screen.getByText('Helpful hint')).toBeInTheDocument();
    });
  });

  it('wraps disabled child in span so hover works', () => {
    renderWithTheme(
      <Tooltip title="Disabled hint" disabled>
        <Button disabled>Disabled button</Button>
      </Tooltip>
    );

    const button = screen.getByText('Disabled button');
    const wrapper = button.closest('span');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.tagName).toBe('SPAN');
  });

  it('opens on click when trigger is click', async () => {
    const user = userEvent.setup();
    renderWithTheme(
      <Tooltip title="Click hint" trigger="click">
        <Button>Click me</Button>
      </Tooltip>
    );

    expect(screen.queryByText('Click hint')).not.toBeInTheDocument();

    await user.click(screen.getByText('Click me'));

    await waitFor(() => {
      expect(screen.getByText('Click hint')).toBeInTheDocument();
    });
  });
});
