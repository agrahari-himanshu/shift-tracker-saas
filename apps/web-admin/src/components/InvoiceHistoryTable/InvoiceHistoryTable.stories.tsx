import type { Meta, StoryObj } from '@storybook/react';
import { InvoiceHistoryTable } from './InvoiceHistoryTable';

const meta: Meta<typeof InvoiceHistoryTable> = {
  title: 'Components/InvoiceHistoryTable',
  component: InvoiceHistoryTable,
};
export default meta;

type Story = StoryObj<typeof InvoiceHistoryTable>;

const invoices = [
  {
    id: 'inv-1',
    provider: 'STRIPE' as const,
    amount: '49.00',
    currency: 'USD',
    status: 'PAID' as const,
    issuedAt: new Date('2026-08-01'),
    paidAt: new Date('2026-08-01'),
  },
  {
    id: 'inv-2',
    provider: 'STRIPE' as const,
    amount: '49.00',
    currency: 'USD',
    status: 'PENDING' as const,
    issuedAt: new Date('2026-09-01'),
    paidAt: null,
  },
];

export const Default: Story = {
  args: { invoices, isLoading: false, page: 0, pageCount: 1, onPageChange: () => {} },
};

export const Empty: Story = {
  args: { invoices: [], isLoading: false, page: 0, pageCount: 1, onPageChange: () => {} },
};

export const Loading: Story = {
  args: { invoices: [], isLoading: true, page: 0, pageCount: 1, onPageChange: () => {} },
};
