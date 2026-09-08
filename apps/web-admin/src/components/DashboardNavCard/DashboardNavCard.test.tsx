import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { DashboardNavCard } from './DashboardNavCard';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('DashboardNavCard', () => {
  it('renders the title and description', () => {
    renderWithTheme(
      <DashboardNavCard title="Team" description="Invite and manage owners/managers" onNavigate={vi.fn()} />,
    );
    expect(screen.getByText('Team')).toBeInTheDocument();
    expect(screen.getByText('Invite and manage owners/managers')).toBeInTheDocument();
  });

  it('calls onNavigate when clicked — never navigates or reads context itself', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithTheme(<DashboardNavCard title="Team" description="desc" onNavigate={onNavigate} />);
    await user.click(screen.getByRole('button', { name: /team/i }));
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});
