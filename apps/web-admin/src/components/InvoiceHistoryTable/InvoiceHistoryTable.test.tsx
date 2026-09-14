import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import type { InvoiceResponseDto } from '@shift-tracker/types';
import { InvoiceHistoryTable } from './InvoiceHistoryTable';

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

const invoice = {
  id: 'inv-1',
  amount: '49.00',
  currency: 'USD',
  status: 'PAID',
  issuedAt: '2026-09-01T00:00:00.000Z',
  paidAt: '2026-09-02T00:00:00.000Z',
} as unknown as InvoiceResponseDto;

describe('InvoiceHistoryTable', () => {
  it('renders a row per invoice with amount/currency and status', () => {
    renderWithTheme(<InvoiceHistoryTable invoices={[invoice]} isLoading={false} page={0} pageCount={1} onPageChange={vi.fn()} />);
    expect(screen.getByText('49.00 USD')).toBeInTheDocument();
    expect(screen.getByText('PAID')).toBeInTheDocument();
  });

  it('shows a loading empty-message while isLoading is true', () => {
    renderWithTheme(<InvoiceHistoryTable invoices={[]} isLoading={true} page={0} pageCount={1} onPageChange={vi.fn()} />);
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('shows a "no invoices" empty-message when not loading and empty', () => {
    renderWithTheme(<InvoiceHistoryTable invoices={[]} isLoading={false} page={0} pageCount={1} onPageChange={vi.fn()} />);
    expect(screen.getByText('No invoices yet.')).toBeInTheDocument();
  });

  it('renders "—" for a null paidAt', () => {
    const unpaid = { ...invoice, paidAt: null } as unknown as InvoiceResponseDto;
    renderWithTheme(<InvoiceHistoryTable invoices={[unpaid]} isLoading={false} page={0} pageCount={1} onPageChange={vi.fn()} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
