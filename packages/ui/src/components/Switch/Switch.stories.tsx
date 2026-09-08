import type { Meta, StoryObj } from '@storybook/react';
import { Switch } from './Switch';

const meta: Meta<typeof Switch> = {
  component: Switch,
  argTypes: {
    checked: { control: 'boolean' },
    disabled: { control: 'boolean' },
    error: { control: 'boolean' },
    labelPlacement: { control: 'select', options: ['start', 'end', 'top', 'bottom'] },
  },
};

export default meta;
type Story = StoryObj<typeof Switch>;

export const Off: Story = {
  args: { checked: false, onChange: () => {}, label: 'Enable notifications' },
};

export const On: Story = {
  args: { checked: true, onChange: () => {}, label: 'Enabled' },
};

export const Disabled: Story = {
  args: { checked: false, disabled: true, onChange: () => {}, label: 'Disabled' },
};

export const Error: Story = {
  args: { checked: false, error: true, onChange: () => {}, label: 'Invalid state' },
};
