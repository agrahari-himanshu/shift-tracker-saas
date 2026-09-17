import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PinPad } from './PinPad';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('PinPad', () => {
  it('renders one dot indicator per maxLength position', () => {
    renderWithTheme(<PinPad value="12" maxLength={4} onDigit={vi.fn()} onBackspace={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByTestId('pin-pad-dots').children).toHaveLength(4);
  });

  it('calls onDigit with the pressed digit', async () => {
    const user = userEvent.setup();
    const onDigit = vi.fn();
    renderWithTheme(<PinPad value="" onDigit={onDigit} onBackspace={vi.fn()} onClear={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: '7' }));
    expect(onDigit).toHaveBeenCalledWith('7');
  });

  it('calls onBackspace when the backspace key is pressed', async () => {
    const user = userEvent.setup();
    const onBackspace = vi.fn();
    renderWithTheme(<PinPad value="1" onDigit={vi.fn()} onBackspace={onBackspace} onClear={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /backspace/i }));
    expect(onBackspace).toHaveBeenCalledOnce();
  });

  it('calls onClear when the clear key is pressed', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    renderWithTheme(<PinPad value="123" onDigit={vi.fn()} onBackspace={vi.fn()} onClear={onClear} />);

    await user.click(screen.getByRole('button', { name: /clear/i }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('disables every digit key once maxLength is reached', () => {
    renderWithTheme(<PinPad value="1234" maxLength={4} onDigit={vi.fn()} onBackspace={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByRole('button', { name: '5' })).toBeDisabled();
  });

  it('disables every key while disabled is true', () => {
    renderWithTheme(<PinPad value="" disabled onDigit={vi.fn()} onBackspace={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /backspace/i })).toBeDisabled();
  });

  it('does not call onDigit when clicking a disabled digit key', () => {
    const onDigit = vi.fn();
    renderWithTheme(<PinPad value="1234" maxLength={4} onDigit={onDigit} onBackspace={vi.fn()} onClear={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '5' }));
    expect(onDigit).not.toHaveBeenCalled();
  });
});
