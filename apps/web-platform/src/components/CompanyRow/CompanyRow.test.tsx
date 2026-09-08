import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router';
import { theme } from '@shift-tracker/ui';
import { CompanyRow } from './CompanyRow';

const activeCompany = { id: 'c1', name: 'Acme', slug: 'acme', status: 'ACTIVE' as const, planStatus: 'ACTIVE' as const, ownerUserId: 'u1', ownerEmail: 'owner@acme.com', createdAt: new Date('2026-01-01') };
const suspendedCompany = { ...activeCompany, id: 'c2', status: 'SUSPENDED' as const };

const renderWithTheme = (component: React.ReactNode) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>{component}</MemoryRouter>
    </ThemeProvider>,
  );

describe('CompanyRow', () => {
  it('renders the company name, owner email, and status', () => {
    renderWithTheme(<CompanyRow company={activeCompany} onSuspend={vi.fn()} onReinstate={vi.fn()} />);
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('owner@acme.com')).toBeInTheDocument();
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });

  it('shows a Suspend action for an ACTIVE company and calls onSuspend with its id', async () => {
    const user = userEvent.setup();
    const onSuspend = vi.fn();
    renderWithTheme(<CompanyRow company={activeCompany} onSuspend={onSuspend} onReinstate={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /suspend/i }));
    expect(onSuspend).toHaveBeenCalledWith('c1');
  });

  it('shows a Reinstate action for a SUSPENDED company and calls onReinstate with its id', async () => {
    const user = userEvent.setup();
    const onReinstate = vi.fn();
    renderWithTheme(<CompanyRow company={suspendedCompany} onSuspend={vi.fn()} onReinstate={onReinstate} />);
    await user.click(screen.getByRole('button', { name: /reinstate/i }));
    expect(onReinstate).toHaveBeenCalledWith('c2');
  });
});
