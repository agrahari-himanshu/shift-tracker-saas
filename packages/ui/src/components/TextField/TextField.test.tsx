import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { TextField } from './TextField';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('TextField', () => {
  it('renders a label and current value', () => {
    renderWithTheme(<TextField label="Email" value="a@b.com" onChange={vi.fn()} />);
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.com');
  });

  it('calls onChange with the new value on input', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    renderWithTheme(<TextField label="Email" value="" onChange={handleChange} />);
    await user.type(screen.getByLabelText('Email'), 'x');
    expect(handleChange).toHaveBeenCalledWith('x');
  });

  it('renders an error message and marks the field invalid', () => {
    renderWithTheme(<TextField label="Email" value="" onChange={vi.fn()} error="Required" />);
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
  });

  it('renders as a password field when type=password', () => {
    renderWithTheme(<TextField label="Password" value="" onChange={vi.fn()} type="password" />);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });
});
