import type { Meta, StoryObj } from '@storybook/react';
import { fn } from '@storybook/test';
import { ShiftFormDialog } from './ShiftFormDialog';

const meta: Meta<typeof ShiftFormDialog> = {
  title: 'Components/ShiftFormDialog',
  component: ShiftFormDialog,
};
export default meta;

type Story = StoryObj<typeof ShiftFormDialog>;

const staffList = [
  { id: 'staff-1', name: 'Alex Rivera' },
  { id: 'staff-2', name: 'Jordan Smith' },
  { id: 'staff-3', name: 'Casey Johnson' },
];

export const AddShift: Story = {
  args: {
    open: true,
    staffList,
    isSubmitting: false,
    onSubmit: fn(),
    onCancel: fn(),
  },
};

export const EditShift: Story = {
  args: {
    open: true,
    staffList,
    initialValues: {
      staffId: 'staff-1',
      date: '2026-09-14',
      startTime: '09:00',
      endTime: '17:00',
    },
    isSubmitting: false,
    onSubmit: fn(),
    onCancel: fn(),
  },
};

export const Submitting: Story = {
  args: {
    open: true,
    staffList,
    initialValues: {
      staffId: 'staff-2',
      date: '2026-09-15',
      startTime: '08:00',
      endTime: '16:00',
    },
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
