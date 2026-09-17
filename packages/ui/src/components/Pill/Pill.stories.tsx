import type { Meta, StoryObj } from '@storybook/react';
import { Pill } from './Pill';

const meta: Meta<typeof Pill> = {
  title: 'Components/Pill',
  component: Pill,
  argTypes: {
    variant: { control: 'select', options: ['outlined', 'filled'] },
  },
};
export default meta;

type Story = StoryObj<typeof Pill>;

export const Outlined: Story = {
  args: { variant: 'outlined', children: 'Mon, Sep 15' },
};

export const Filled: Story = {
  args: { variant: 'filled', children: '09:41:07' },
};

export const OutlinedWithLabelProp: Story = {
  args: { variant: 'outlined', label: 'Riverside Grill' },
};
