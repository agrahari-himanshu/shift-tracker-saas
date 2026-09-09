import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Dropdown } from './Dropdown';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const options = [
  { value: 'UP', label: 'Up' },
  { value: 'DOWN', label: 'Down' },
  { value: 'NEAREST', label: 'Nearest' },
];

describe('Dropdown', () => {
  it('renders the label and selected value', () => {
    renderWithTheme(<Dropdown label="Rounding direction" value="UP" options={options} onChange={() => {}} />);
    const combobox = screen.getByRole('combobox');
    expect(combobox).toBeInTheDocument();
    expect(screen.getByText('Up')).toBeInTheDocument();
  });

  it('calls onChange with the selected value in single-select mode', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<Dropdown label="Rounding direction" value="UP" options={options} onChange={handleChange} />);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: 'Down' }));
    expect(handleChange).toHaveBeenCalledWith('DOWN');
  });

  it('renders an error message', () => {
    renderWithTheme(
      <Dropdown label="Rounding direction" value="" options={options} onChange={() => {}} error="Required" />,
    );
    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('supports multi-select mode with array values', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(
      <Dropdown
        label="Select options"
        value={['UP', 'DOWN']}
        options={options}
        onChange={handleChange}
        multiple
      />,
    );
    // Verify initial selected values render correctly
    expect(screen.getByText('Up, Down')).toBeInTheDocument();
    // Click to open and select an additional option
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: 'Nearest' }));
    // Verify onChange is called with all three selected values
    expect(handleChange).toHaveBeenCalledWith(['UP', 'DOWN', 'NEAREST']);
  });
});
