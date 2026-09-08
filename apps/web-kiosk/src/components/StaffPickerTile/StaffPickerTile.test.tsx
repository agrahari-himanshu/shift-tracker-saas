import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { StaffPickerTile } from './StaffPickerTile';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('StaffPickerTile', () => {
  it('renders the staff name', () => {
    renderWithTheme(<StaffPickerTile staff={{ id: 's1', name: 'Jordan Lee' }} onSelect={vi.fn()} />);
    expect(screen.getByText('Jordan Lee')).toBeInTheDocument();
  });

  it('renders the initial as an avatar fallback', () => {
    renderWithTheme(<StaffPickerTile staff={{ id: 's1', name: 'Jordan Lee' }} onSelect={vi.fn()} />);
    expect(screen.getByText('J')).toBeInTheDocument();
  });

  it('calls onSelect with the staff id when tapped', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    renderWithTheme(<StaffPickerTile staff={{ id: 's1', name: 'Jordan Lee' }} onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: /jordan lee/i }));
    expect(onSelect).toHaveBeenCalledWith('s1');
  });
});
