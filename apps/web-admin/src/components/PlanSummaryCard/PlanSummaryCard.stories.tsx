import type { Meta, StoryObj } from '@storybook/react';
import { PlanSummaryCard } from './PlanSummaryCard';

const meta: Meta<typeof PlanSummaryCard> = {
  title: 'Components/PlanSummaryCard',
  component: PlanSummaryCard,
};
export default meta;

type Story = StoryObj<typeof PlanSummaryCard>;

export const Active: Story = {
  args: {
    planName: 'Pro',
    status: 'ACTIVE',
    currentPeriodStart: new Date('2026-09-01'),
    currentPeriodEnd: new Date('2026-10-01'),
    trialEndsAt: null,
    cancelAtPeriodEnd: false,
  },
};

export const Trialing: Story = {
  args: {
    planName: 'Pro',
    status: 'TRIALING',
    currentPeriodStart: new Date('2026-09-01'),
    currentPeriodEnd: new Date('2026-10-01'),
    trialEndsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    cancelAtPeriodEnd: false,
  },
};

export const CancelingAtPeriodEnd: Story = {
  args: {
    planName: 'Enterprise',
    status: 'ACTIVE',
    currentPeriodStart: new Date('2026-09-01'),
    currentPeriodEnd: new Date('2026-10-01'),
    trialEndsAt: null,
    cancelAtPeriodEnd: true,
  },
};

export const PastDue: Story = {
  args: {
    planName: 'Pro',
    status: 'PAST_DUE',
    currentPeriodStart: new Date('2026-09-01'),
    currentPeriodEnd: new Date('2026-10-01'),
    trialEndsAt: null,
    cancelAtPeriodEnd: false,
  },
};
