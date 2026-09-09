import type { Meta, StoryObj } from '@storybook/react';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { WeeklyCalendarGrid } from './WeeklyCalendarGrid';

const meta: Meta<typeof WeeklyCalendarGrid> = {
  title: 'Components/WeeklyCalendarGrid',
  component: WeeklyCalendarGrid,
};
export default meta;

type Story = StoryObj<typeof WeeklyCalendarGrid>;

const staffList = [
  { id: 'staff-1', name: 'Alex Rivera' },
  { id: 'staff-2', name: 'Jordan Smith' },
  { id: 'staff-3', name: 'Casey Johnson' },
];

const baseShift = {
  restaurantId: 'rest-1',
  companyId: 'company-1',
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

export const SingleShift: Story = {
  args: {
    weekStartDate: '2026-09-14',
    staffList,
    shifts: [
      {
        id: 'shift-1',
        staffId: 'staff-1',
        startTime: '2026-09-14T09:00:00.000Z',
        endTime: '2026-09-14T17:00:00.000Z',
        source: 'MANUAL' as const,
        ...baseShift,
      },
    ] as unknown as ShiftResponseDto[],
    onSlotClick: () => {},
    onShiftClick: () => {},
  },
};

export const MultipleShifts: Story = {
  args: {
    weekStartDate: '2026-09-14',
    staffList,
    shifts: [
      {
        id: 'shift-1',
        staffId: 'staff-1',
        startTime: '2026-09-14T09:00:00.000Z',
        endTime: '2026-09-14T17:00:00.000Z',
        source: 'MANUAL' as const,
        ...baseShift,
      },
      {
        id: 'shift-2',
        staffId: 'staff-1',
        startTime: '2026-09-15T10:00:00.000Z',
        endTime: '2026-09-15T18:00:00.000Z',
        source: 'AI_GENERATED' as const,
        ...baseShift,
      },
      {
        id: 'shift-3',
        staffId: 'staff-2',
        startTime: '2026-09-14T06:00:00.000Z',
        endTime: '2026-09-14T14:00:00.000Z',
        source: 'MANUAL' as const,
        ...baseShift,
      },
      {
        id: 'shift-4',
        staffId: 'staff-2',
        startTime: '2026-09-16T08:00:00.000Z',
        endTime: '2026-09-16T16:00:00.000Z',
        source: 'MANUAL' as const,
        ...baseShift,
      },
    ] as unknown as ShiftResponseDto[],
    onSlotClick: () => {},
    onShiftClick: () => {},
  },
};

export const NoShifts: Story = {
  args: {
    weekStartDate: '2026-09-14',
    staffList,
    shifts: [],
    onSlotClick: () => {},
    onShiftClick: () => {},
  },
};

export const NoStaff: Story = {
  args: {
    weekStartDate: '2026-09-14',
    staffList: [],
    shifts: [],
    onSlotClick: () => {},
    onShiftClick: () => {},
  },
};

export const WithClickHandlers: Story = {
  args: {
    weekStartDate: '2026-09-14',
    staffList,
    shifts: [
      {
        id: 'shift-1',
        staffId: 'staff-1',
        startTime: '2026-09-14T09:00:00.000Z',
        endTime: '2026-09-14T17:00:00.000Z',
        source: 'MANUAL' as const,
        ...baseShift,
      },
    ] as unknown as ShiftResponseDto[],
    onSlotClick: (staffId: string, date: string) => alert(`Slot clicked: ${staffId} on ${date}`),
    onShiftClick: (shiftId: string) => alert(`Shift clicked: ${shiftId}`),
  },
};
