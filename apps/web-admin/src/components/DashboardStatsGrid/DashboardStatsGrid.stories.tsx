import type { Meta, StoryObj } from '@storybook/react';
import { DashboardStatsGrid } from './DashboardStatsGrid';

const meta: Meta<typeof DashboardStatsGrid> = {
  title: 'Components/DashboardStatsGrid',
  component: DashboardStatsGrid,
};
export default meta;

type Story = StoryObj<typeof DashboardStatsGrid>;

export const Default: Story = {
  args: {
    summary: {
      companyId: 'company-1',
      openShiftCount: 12,
      openTimeLogCount: 5,
      pendingCorrectionCount: 2,
      activeStaffCount: 34,
    },
    isLoading: false,
  },
};

export const Loading: Story = { args: { summary: null, isLoading: true } };
