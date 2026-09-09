import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { TimePicker } from './TimePicker';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('TimePicker', () => {
  it('renders the label and value', () => {
    renderWithTheme(<TimePicker label="Start time" value="09:00" onChange={() => {}} />);
    expect(screen.getByLabelText('Start time')).toHaveValue('09:00');
  });

  it('calls onChange with the new HH:mm string', () => {
    const handleChange = vi.fn();
    renderWithTheme(<TimePicker label="Start time" value="" onChange={handleChange} />);
    const input = screen.getByLabelText('Start time');
    fireEvent.change(input, { target: { value: '17:30' } });
    expect(handleChange).toHaveBeenCalledWith('17:30');
  });

  it('renders an error message', () => {
    renderWithTheme(<TimePicker label="Start time" value="" onChange={() => {}} error="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
  });
});
