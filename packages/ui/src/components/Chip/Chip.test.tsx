import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import FiberNewIcon from '@mui/icons-material/FiberNew';
import { theme } from '../../theme';
import { Chip } from './Chip';

const renderWithTheme = (component: React.ReactNode) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe('Chip', () => {
  it('renders label', () => {
    renderWithTheme(<Chip label="New" variant="status" color="new" />);
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  it('renders status variant with dot', () => {
    const { container } = renderWithTheme(
      <Chip label="Started" variant="status" color="started" />
    );
    expect(container.querySelector('.MuiChip-root')).toBeInTheDocument();
  });

  it('renders pill variant', () => {
    renderWithTheme(<Chip label="Booked" variant="pill" color="booked" />);
    expect(screen.getByText('Booked')).toBeInTheDocument();
  });

  it('renders financial variant', () => {
    renderWithTheme(<Chip label="Paid" variant="financial" color="paid" />);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('defaults to status variant', () => {
    renderWithTheme(<Chip label="Default" />);
    expect(screen.getByText('Default')).toBeInTheDocument();
  });

  it('is disabled when disabled prop is true', () => {
    renderWithTheme(<Chip label="Disabled" disabled={true} />);
    const chip = screen.getByText('Disabled').closest('.MuiChip-root');
    expect(chip).toHaveClass('Mui-disabled');
  });
});
