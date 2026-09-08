import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Checkbox } from './Checkbox';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Checkbox', () => {
  it('renders with label', () => {
    renderWithTheme(<Checkbox checked={false} onChange={() => {}} label="Select all staff" />);
    expect(screen.getByText('Select all staff')).toBeInTheDocument();
  });

  it('calls onChange when clicked', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(
      <Checkbox checked={false} onChange={handleChange} label="Select" />
    );
    await user.click(screen.getByRole('checkbox'));
    expect(handleChange).toHaveBeenCalledWith(true);
  });

  it('renders checked state', () => {
    renderWithTheme(<Checkbox checked={true} onChange={() => {}} label="Selected" />);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('renders indeterminate state', () => {
    const { container } = renderWithTheme(
      <Checkbox checked={false} onChange={() => {}} indeterminate={true} label="Partial" />
    );
    const checkbox = container.querySelector('input[type="checkbox"]');
    expect(checkbox).toHaveProperty('indeterminate', true);
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(
      <Checkbox checked={false} onChange={() => {}} disabled={true} label="Disabled" />
    );
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});
