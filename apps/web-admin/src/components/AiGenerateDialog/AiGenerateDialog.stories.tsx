import type { Meta, StoryObj } from '@storybook/react';
import { fn } from '@storybook/test';
import { AiGenerateDialog } from './AiGenerateDialog';

const meta: Meta<typeof AiGenerateDialog> = {
  title: 'Components/AiGenerateDialog',
  component: AiGenerateDialog,
};
export default meta;

type Story = StoryObj<typeof AiGenerateDialog>;

const staffList = [
  { id: 'staff-1', name: 'Alex Rivera' },
  { id: 'staff-2', name: 'Jordan Smith' },
  { id: 'staff-3', name: 'Casey Johnson' },
  { id: 'staff-4', name: 'Morgan Lee' },
];

export const Open: Story = {
  args: {
    open: true,
    staffList,
    isSubmitting: false,
    onSubmit: fn(),
    onCancel: fn(),
  },
};

export const Submitting: Story = {
  args: {
    open: true,
    staffList,
    isSubmitting: true,
    onSubmit: fn(),
    onCancel: fn(),
  },
};

export const Closed: Story = {
  args: {
    open: false,
    staffList,
    isSubmitting: false,
    onSubmit: fn(),
    onCancel: fn(),
  },
};
