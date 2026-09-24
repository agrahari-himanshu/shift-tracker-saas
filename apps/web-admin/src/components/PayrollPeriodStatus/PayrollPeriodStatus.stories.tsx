import type { Meta, StoryObj } from '@storybook/react';
import type { PayrollPeriodResponseDto } from '@shift-tracker/types';
import { PayrollPeriodStatus } from './PayrollPeriodStatus';

const meta: Meta<typeof PayrollPeriodStatus> = {
  title: 'Components/PayrollPeriodStatus',
  component: PayrollPeriodStatus,
};
export default meta;

type Story = StoryObj<typeof PayrollPeriodStatus>;

const basePeriod = {
  id: 'period-1',
  restaurantId: 'r1',
  companyId: 'c1',
  periodStart: new Date('2026-09-01'),
  periodEnd: new Date('2026-09-15'),
  status: 'OPEN',
  lockedAt: null,
  lockedByUserId: null,
  reopenedAt: null,
  reopenedByUserId: null,
  needsReexport: false,
  createdAt: new Date('2026-09-01'),
  updatedAt: new Date('2026-09-01'),
} as unknown as PayrollPeriodResponseDto;

export const OpenOwnerView: Story = {
  args: { period: basePeriod, canManage: true, isSubmitting: false, onLock: () => {}, onReopen: () => {} },
};

export const LockedOwnerView: Story = {
  args: { period: { ...basePeriod, status: 'LOCKED' }, canManage: true, isSubmitting: false, onLock: () => {}, onReopen: () => {} },
};

export const LockedManagerView: Story = {
  args: { period: { ...basePeriod, status: 'LOCKED' }, canManage: false, isSubmitting: false, onLock: () => {}, onReopen: () => {} },
};

export const NoPeriod: Story = {
  args: { period: null, canManage: true, isSubmitting: false, onLock: () => {}, onReopen: () => {} },
};
