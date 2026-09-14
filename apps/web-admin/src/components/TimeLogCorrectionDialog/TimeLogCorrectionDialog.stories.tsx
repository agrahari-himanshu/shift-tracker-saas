import type { Meta, StoryObj } from '@storybook/react';
import { TimeLogCorrectionDialog } from './TimeLogCorrectionDialog';

const meta: Meta<typeof TimeLogCorrectionDialog> = {
  title: 'Components/TimeLogCorrectionDialog',
  component: TimeLogCorrectionDialog,
};

export default meta;
type Story = StoryObj<typeof TimeLogCorrectionDialog>;

export const Default: Story = {
  args: {
    open: true,
    initialValues: { clockInAt: '2026-09-14T09:00:00.000Z', clockOutAt: '2026-09-14T17:00:00.000Z' },
    isSubmitting: false,
    onSubmit: () => {},
    onCancel: () => {},
  },
};

export const Submitting: Story = {
  args: {
    ...Default.args,
    isSubmitting: true,
  },
};
