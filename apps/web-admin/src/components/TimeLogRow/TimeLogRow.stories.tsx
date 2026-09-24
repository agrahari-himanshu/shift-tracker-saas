import type { Meta, StoryObj } from '@storybook/react';
import { TimeLogRow } from './TimeLogRow';

const meta: Meta<typeof TimeLogRow> = {
  title: 'Components/TimeLogRow',
  component: TimeLogRow,
};

export default meta;
type Story = StoryObj<typeof TimeLogRow>;

const baseTimeLog = {
  id: 'tl1',
  restaurantId: 'r1',
  companyId: 'c1',
  staffId: 's1',
  clockInAt: new Date('2026-09-10T09:00:00Z'),
  clockOutAt: new Date('2026-09-10T17:00:00Z'),
  breaks: [{ id: 'b1', breakStartAt: new Date('2026-09-10T12:00:00Z'), breakEndAt: new Date('2026-09-10T12:30:00Z') }],
  breakMinutes: 30,
  paidMinutes: 450,
  adjustmentPolicySnapshot: { roundingDirection: 'NEAREST', roundingIntervalMinutes: 15 },
  deviceId: null,
  abandonedAlertSentAt: null,
  autoClosedAt: null,
  createdAt: new Date('2026-09-10T09:00:00Z'),
  updatedAt: new Date('2026-09-10T17:00:00Z'),
};

export const Default: Story = {
  args: {
    timeLog: baseTimeLog,
    staffName: 'Alex Rivera',
    onCorrect: () => {},
  },
};

export const Abandoned: Story = {
  args: {
    timeLog: {
      ...baseTimeLog,
      clockOutAt: null,
      paidMinutes: null,
      breakMinutes: null,
      adjustmentPolicySnapshot: null,
      abandonedAlertSentAt: new Date('2026-09-10T21:00:00Z'),
    },
    staffName: 'Jamie Chen',
    onCorrect: () => {},
  },
};
