import type { Meta, StoryObj } from '@storybook/react';
import { ReportDateRangePicker } from './ReportDateRangePicker';

const meta: Meta<typeof ReportDateRangePicker> = {
  title: 'Components/ReportDateRangePicker',
  component: ReportDateRangePicker,
};
export default meta;

type Story = StoryObj<typeof ReportDateRangePicker>;

export const Default: Story = {
  args: {
    timezone: 'America/New_York',
    startDate: '2026-01-01',
    endDate: '2026-01-31',
    onStartDateChange: () => {},
    onEndDateChange: () => {},
    onApply: () => {},
  },
};

export const Disabled: Story = {
  args: {
    ...Default.args,
    disabled: true,
  },
};

export const WithError: Story = {
  args: {
    ...Default.args,
    error: 'End date must be after start date',
  },
};
