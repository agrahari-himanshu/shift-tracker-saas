import type { Meta, StoryObj } from '@storybook/react';
import { Label } from './Label';

const meta = {
  component: Label,
  title: 'Foundation Atoms/Label',
  argTypes: {
    children: { control: 'text' },
    htmlFor: { control: 'text' },
    required: { control: 'boolean' },
  },
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: 'Email Address',
  },
};

export const Required: Story = {
  args: {
    children: 'Email Address',
    required: true,
  },
};
