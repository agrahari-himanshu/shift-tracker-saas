import type { Meta, StoryObj } from '@storybook/react';
import { UsageLimitList } from './UsageLimitList';

const meta: Meta<typeof UsageLimitList> = {
  title: 'Components/UsageLimitList',
  component: UsageLimitList,
};
export default meta;

type Story = StoryObj<typeof UsageLimitList>;

export const WithinLimits: Story = {
  args: {
    items: [
      { key: 'restaurants', label: 'Restaurants', used: 2, limit: 5 },
      { key: 'staff', label: 'Staff', used: 12, limit: 50 },
    ],
  },
};

export const OverLimit: Story = {
  args: {
    items: [
      { key: 'restaurants', label: 'Restaurants', used: 6, limit: 5 },
      { key: 'staff', label: 'Staff', used: 12, limit: 50 },
    ],
  },
};

export const Unlimited: Story = {
  args: {
    items: [
      { key: 'restaurants', label: 'Restaurants', used: 8, limit: null },
      { key: 'staff', label: 'Staff', used: 40, limit: null },
    ],
  },
};
