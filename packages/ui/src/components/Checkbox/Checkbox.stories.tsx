import type { Meta, StoryObj } from '@storybook/react';
import { Checkbox } from './Checkbox';

const meta: Meta<typeof Checkbox> = {
  component: Checkbox,
  argTypes: {
    checked: { control: 'boolean' },
    disabled: { control: 'boolean' },
    indeterminate: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Unchecked: Story = {
  args: { checked: false, onChange: () => {}, label: 'Select item' },
};

export const Checked: Story = {
  args: { checked: true, onChange: () => {}, label: 'Selected' },
};

export const Indeterminate: Story = {
  args: { checked: false, indeterminate: true, onChange: () => {}, label: 'Partial selection' },
};

export const Disabled: Story = {
  args: { checked: false, disabled: true, onChange: () => {}, label: 'Disabled' },
};
