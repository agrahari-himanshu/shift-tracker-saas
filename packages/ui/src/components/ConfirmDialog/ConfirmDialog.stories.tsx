import type { Meta, StoryObj } from '@storybook/react';
import { ConfirmDialog } from './ConfirmDialog';

const meta: Meta<typeof ConfirmDialog> = {
  title: 'Components/ConfirmDialog',
  component: ConfirmDialog,
};
export default meta;

type Story = StoryObj<typeof ConfirmDialog>;

export const SuspendCompany: Story = {
  args: {
    open: true,
    title: 'Suspend company',
    description: 'This blocks all Owners, Managers, and kiosks for this company until reinstated.',
    confirmLabel: 'Suspend',
    confirmColor: 'error',
  },
};
