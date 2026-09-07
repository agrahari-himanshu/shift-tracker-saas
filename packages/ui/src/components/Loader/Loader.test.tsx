import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Loader } from './Loader';

describe('Loader', () => {
  const renderWithTheme = (component: React.ReactElement) => {
    return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
  };

  test('renders progressbar role', () => {
    renderWithTheme(<Loader />);
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toBeInTheDocument();
  });

  test('renders accessible label when provided', () => {
    renderWithTheme(<Loader label="Loading..." />);
    const label = screen.getByText('Loading...');
    expect(label).toBeInTheDocument();
  });

  test('defaults to medium size (24px)', () => {
    renderWithTheme(<Loader />);
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveStyle('width: 24px');
    expect(progressbar).toHaveStyle('height: 24px');
  });

  test('renders small size (16px) when specified', () => {
    renderWithTheme(<Loader size="small" />);
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveStyle('width: 16px');
    expect(progressbar).toHaveStyle('height: 16px');
  });
});
