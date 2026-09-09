import type { Meta, StoryObj } from '@storybook/react';
import { AbandonedShiftBanner } from './AbandonedShiftBanner';

const meta: Meta<typeof AbandonedShiftBanner> = {
  title: 'Components/AbandonedShiftBanner',
  component: AbandonedShiftBanner,
};
export default meta;

type Story = StoryObj<typeof AbandonedShiftBanner>;

export const SingleShift: Story = {
  args: {
    count: 1,
  },
};

export const MultipleShifts: Story = {
  args: {
    count: 4,
  },
};

export const Hidden: Story = {
  args: {
    count: 0,
  },
};
