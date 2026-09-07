import type { Meta, StoryObj } from '@storybook/react';
import { Tooltip } from './Tooltip';
import { Button } from '../Button';

const meta: Meta<typeof Tooltip> = {
  component: Tooltip,
  argTypes: {
    placement: {
      control: 'select',
      options: ['top', 'bottom', 'left', 'right'],
    },
    trigger: {
      control: 'select',
      options: ['hover', 'click'],
    },
    disabled: {
      control: 'boolean',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Tooltip>;

export const Hover: Story = {
  args: {
    title: 'Helpful hint',
    children: <Button>Hover me</Button>,
  },
};

export const Click: Story = {
  args: {
    title: 'Click hint',
    trigger: 'click',
    children: <Button>Click me</Button>,
  },
};

export const OnDisabledButton: Story = {
  args: {
    title: 'This action is unavailable',
    disabled: true,
    children: <Button disabled>Disabled button</Button>,
  },
};
