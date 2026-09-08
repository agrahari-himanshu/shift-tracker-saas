import type { Meta, StoryObj } from '@storybook/react';
import { Chip } from './Chip';

const meta: Meta<typeof Chip> = {
  component: Chip,
  argTypes: {
    variant: { control: 'select', options: ['status', 'pill', 'financial'] },
    color: { control: 'text' },
    disabled: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Chip>;

export const StatusNew: Story = {
  args: { variant: 'status', label: 'New', color: 'new' },
};

export const StatusStarted: Story = {
  args: { variant: 'status', label: 'Started', color: 'started' },
};

export const StatusComplete: Story = {
  args: { variant: 'status', label: 'Complete', color: 'complete' },
};

export const PillBooked: Story = {
  args: { variant: 'pill', label: 'Booked', color: 'booked' },
};

export const PillComplete: Story = {
  args: { variant: 'pill', label: 'Complete', color: 'complete' },
};

export const FinancialPaid: Story = {
  args: { variant: 'financial', label: 'Paid', color: 'paid' },
};

export const FinancialDue: Story = {
  args: { variant: 'financial', label: 'Due', color: 'due' },
};

export const Disabled: Story = {
  args: { variant: 'status', label: 'Disabled', color: 'ready', disabled: true },
};
