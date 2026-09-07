import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { Divider } from './Divider';

describe('Divider', () => {
  it('renders separator role', () => {
    render(
      <ThemeProvider theme={theme}>
        <Divider />
      </ThemeProvider>
    );
    const divider = screen.getByRole('separator');
    expect(divider).toBeInTheDocument();
  });

  it('renders vertical orientation when specified', () => {
    render(
      <ThemeProvider theme={theme}>
        <Divider orientation="vertical" />
      </ThemeProvider>
    );
    const divider = screen.getByRole('separator');
    expect(divider).toHaveClass('MuiDivider-vertical');
  });
});
