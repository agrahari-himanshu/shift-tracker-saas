import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { DatePickerInput } from './DatePickerInput';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('DatePickerInput', () => {
  it('renders the label and value', () => {
    renderWithTheme(<DatePickerInput label="Week start" value="2026-09-14" onChange={() => {}} />);
    expect(screen.getByLabelText('Week start')).toHaveValue('2026-09-14');
  });

  it('calls onChange with the new ISO date string', () => {
    const handleChange = vi.fn();
    renderWithTheme(<DatePickerInput label="Week start" value="" onChange={handleChange} />);
    const input = screen.getByLabelText('Week start');
    fireEvent.change(input, { target: { value: '2026-09-14' } });
    expect(handleChange).toHaveBeenCalledWith('2026-09-14');
  });

  it('renders an error message', () => {
    renderWithTheme(<DatePickerInput label="Week start" value="" onChange={() => {}} error="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
