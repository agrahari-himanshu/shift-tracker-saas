import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { DunningBanner } from './DunningBanner';

const renderWithProviders = (component: React.ReactNode) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>{component}</MemoryRouter>
    </ThemeProvider>,
  );

describe('DunningBanner', () => {
  it('renders null when isVisible is false', () => {
    const { container } = renderWithProviders(<DunningBanner isVisible={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the notice and a link to /billing when isVisible is true', () => {
    renderWithProviders(<DunningBanner isVisible={true} />);
    expect(screen.getByText(/problem with your payment/i)).toBeInTheDocument();
    const link = screen.getByText('Update billing details');
    expect(link).toBeInTheDocument();
    expect(link.closest('a')).toHaveAttribute('href', '/billing');
  });
});
