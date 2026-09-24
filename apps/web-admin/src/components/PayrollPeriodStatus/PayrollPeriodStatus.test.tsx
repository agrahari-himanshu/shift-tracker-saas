import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import type { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { PayrollPeriodStatus } from './PayrollPeriodStatus';

const openPeriod = {
  id: 'period-1',
  restaurantId: 'r1',
  companyId: 'c1',
  periodStart: new Date('2026-09-01'),
  periodEnd: new Date('2026-09-15'),
  status: 'OPEN',
  lockedAt: null,
  lockedByUserId: null,
  reopenedAt: null,
  reopenedByUserId: null,
  needsReexport: false,
  createdAt: new Date('2026-09-01'),
  updatedAt: new Date('2026-09-01'),
} as unknown as PayrollPeriodResponseDto;

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('PayrollPeriodStatus', () => {
  it('renders a "No period" badge and no action button when there is no period', () => {
    renderWithTheme(<PayrollPeriodStatus period={null} canManage isSubmitting={false} onLock={vi.fn()} onReopen={vi.fn()} />);
    expect(screen.getByText('No period')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders an "Open" badge with a Lock button for an OPEN period when canManage', () => {
    renderWithTheme(<PayrollPeriodStatus period={openPeriod} canManage isSubmitting={false} onLock={vi.fn()} onReopen={vi.fn()} />);
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /lock/i })).toBeInTheDocument();
  });

  it('renders a "Locked" badge with a Reopen button for a LOCKED period when canManage', () => {
    const locked = { ...openPeriod, status: 'LOCKED' as const };
    renderWithTheme(<PayrollPeriodStatus period={locked} canManage isSubmitting={false} onLock={vi.fn()} onReopen={vi.fn()} />);
    expect(screen.getByText('Locked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reopen/i })).toBeInTheDocument();
  });

  it('hides the action button when canManage is false', () => {
    renderWithTheme(<PayrollPeriodStatus period={openPeriod} canManage={false} isSubmitting={false} onLock={vi.fn()} onReopen={vi.fn()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('calls onLock when the Lock button is clicked on an OPEN period', async () => {
    const user = userEvent.setup();
    const onLock = vi.fn();
    renderWithTheme(<PayrollPeriodStatus period={openPeriod} canManage isSubmitting={false} onLock={onLock} onReopen={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /lock/i }));
    expect(onLock).toHaveBeenCalled();
  });

  it('calls onReopen when the Reopen button is clicked on a LOCKED period', async () => {
    const user = userEvent.setup();
    const onReopen = vi.fn();
    const locked = { ...openPeriod, status: 'LOCKED' as const };
    renderWithTheme(<PayrollPeriodStatus period={locked} canManage isSubmitting={false} onLock={vi.fn()} onReopen={onReopen} />);
    await user.click(screen.getByRole('button', { name: /reopen/i }));
    expect(onReopen).toHaveBeenCalled();
  });

  it('disables the action button while isSubmitting', () => {
    renderWithTheme(<PayrollPeriodStatus period={openPeriod} canManage isSubmitting onLock={vi.fn()} onReopen={vi.fn()} />);
    expect(screen.getByRole('button', { name: /lock/i })).toBeDisabled();
  });
});
