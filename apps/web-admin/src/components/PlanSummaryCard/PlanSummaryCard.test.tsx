import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { PlanSummaryCard } from './PlanSummaryCard';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const baseProps = {
  planName: 'Pro',
  status: 'ACTIVE',
  currentPeriodStart: '2026-09-01T00:00:00.000Z',
  currentPeriodEnd: '2026-10-01T00:00:00.000Z',
  trialEndsAt: null,
  cancelAtPeriodEnd: false,
};

describe('PlanSummaryCard', () => {
  it('renders plan name, status badge, and current period', () => {
    renderWithTheme(<PlanSummaryCard {...baseProps} />);
    expect(screen.getByText('Pro')).toBeInTheDocument();
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getByText(/Current period:/)).toBeInTheDocument();
  });

  it('does not render a trial line when trialEndsAt is null', () => {
    renderWithTheme(<PlanSummaryCard {...baseProps} />);
    expect(screen.queryByText(/Trial ends/)).not.toBeInTheDocument();
  });

  it('renders a trial countdown line when trialEndsAt is set', () => {
    const trialEndsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    renderWithTheme(<PlanSummaryCard {...baseProps} trialEndsAt={trialEndsAt} />);
    expect(screen.getByText(/Trial ends/)).toBeInTheDocument();
  });

  it('does not render a cancellation notice when cancelAtPeriodEnd is false', () => {
    renderWithTheme(<PlanSummaryCard {...baseProps} />);
    expect(screen.queryByText(/Cancels at the end/)).not.toBeInTheDocument();
  });

  it('renders a cancellation notice when cancelAtPeriodEnd is true', () => {
    renderWithTheme(<PlanSummaryCard {...baseProps} cancelAtPeriodEnd />);
    expect(screen.getByText(/Cancels at the end of the current period\./)).toBeInTheDocument();
  });
});
