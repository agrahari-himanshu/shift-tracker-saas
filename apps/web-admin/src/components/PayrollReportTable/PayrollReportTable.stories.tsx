import type { Meta, StoryObj } from '@storybook/react';
import { PayrollReportTable } from './PayrollReportTable';

const meta: Meta<typeof PayrollReportTable> = {
  title: 'Components/PayrollReportTable',
  component: PayrollReportTable,
};
export default meta;

type Story = StoryObj<typeof PayrollReportTable>;

const rows = [
  { staffId: '1', staffName: 'Jamie Rivera', totalPaidMinutes: 2400, totalBreakMinutes: 180, timeLogCount: 10 },
  { staffId: '2', staffName: 'Sam Okafor', totalPaidMinutes: 1980, totalBreakMinutes: 120, timeLogCount: 8 },
];

export const Default: Story = { args: { rows, isLoading: false } };
export const Loading: Story = { args: { rows: [], isLoading: true } };
export const Empty: Story = { args: { rows: [], isLoading: false } };
