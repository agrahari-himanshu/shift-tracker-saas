import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Switch } from './Switch';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Switch', () => {
  it('renders with label', () => {
    renderWithTheme(
      <Switch checked={false} onChange={() => {}} label="Enable notifications" />
    );
    expect(screen.getByText('Enable notifications')).toBeInTheDocument();
  });

  it('calls onChange when toggled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<Switch checked={false} onChange={handleChange} label="Toggle" />);
    await user.click(screen.getByRole('checkbox'));
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('renders checked state', () => {
    renderWithTheme(<Switch checked={true} onChange={() => {}} label="On" />);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(
      <Switch checked={false} onChange={() => {}} disabled={true} label="Disabled" />
    );
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });

  it('applies error class to switchBase slot when error prop is true', () => {
    const { container } = renderWithTheme(
      <Switch checked={false} onChange={() => {}} error={true} label="Error" />
    );
    const switchBase = container.querySelector('.MuiSwitch-switchBase');
    expect(switchBase).toHaveClass('Mui-error');
  });

  it('does not apply error class when error prop is false', () => {
    const { container } = renderWithTheme(
      <Switch checked={false} onChange={() => {}} error={false} label="Normal" />
    );
    const switchBase = container.querySelector('.MuiSwitch-switchBase');
    expect(switchBase).not.toHaveClass('Mui-error');
  });
});
