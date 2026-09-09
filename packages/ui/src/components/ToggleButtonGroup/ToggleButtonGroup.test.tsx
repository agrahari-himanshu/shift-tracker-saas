import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { ToggleButtonGroup } from './ToggleButtonGroup';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const options = [
  { value: 'COMPANY', label: 'Company' },
  { value: 'RESTAURANT', label: 'Restaurant' },
];

describe('ToggleButtonGroup', () => {
  it('renders every option and marks the selected one pressed', () => {
    renderWithTheme(<ToggleButtonGroup value="COMPANY" options={options} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Company' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Restaurant' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onChange with the newly selected value', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<ToggleButtonGroup value="COMPANY" options={options} onChange={handleChange} />);
    await user.click(screen.getByRole('button', { name: 'Restaurant' }));
    expect(handleChange).toHaveBeenCalledWith('RESTAURANT');
  });

  it('does not call onChange when clicking the already-selected option', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<ToggleButtonGroup value="COMPANY" options={options} onChange={handleChange} />);
    await user.click(screen.getByRole('button', { name: 'Company' }));
    expect(handleChange).not.toHaveBeenCalled();
  });
});
