import type { Meta, StoryObj } from '@storybook/react';
import { PlanActionsPanel } from './PlanActionsPanel';

const meta: Meta<typeof PlanActionsPanel> = {
  title: 'Components/PlanActionsPanel',
  component: PlanActionsPanel,
};
export default meta;

type Story = StoryObj<typeof PlanActionsPanel>;

export const Default: Story = {
  args: {
    selectedPlanKey: 'PRO',
    onSelectedPlanKeyChange: () => {},
    onChangePlan: () => {},
    isChangingPlan: false,
    checkoutError: null,
    onRequestCancel: () => {},
    isCancelDisabled: false,
    cancelError: null,
  },
};

export const WithErrors: Story = {
  args: {
    ...Default.args,
    checkoutError: 'A checkout session is already in progress.',
    cancelError: 'No real provider subscription to act on yet — use checkout instead.',
  },
};

export const Busy: Story = {
  args: {
    ...Default.args,
    isChangingPlan: true,
    isCancelDisabled: true,
  },
};
