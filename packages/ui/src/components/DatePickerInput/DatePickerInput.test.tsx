import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { DatePickerInput } from './DatePickerInput';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('DatePickerInput', () => {
  it('renders the label and value', () => {
    renderWithTheme(<DatePickerInput label="Week start" value="2026-09-14" onChange={() => {}} />);
    expect(screen.getByLabelText('Week start')).toHaveValue('2026-09-14');
  });

  it('calls onChange with the new ISO date string', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<DatePickerInput label="Week start" value="" onChange={handleChange} />);
    const input = screen.getByLabelText('Week start');
    await user.type(input, '09/14/2026');
    expect(handleChange).toHaveBeenCalledWith('2026-09-14');
  });

  it('renders an error message', () => {
    renderWithTheme(<DatePickerInput label="Week start" value="" onChange={() => {}} error="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
