import type { Meta, StoryObj } from '@storybook/react';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftBlock } from './ShiftBlock';

const meta: Meta<typeof ShiftBlock> = {
  title: 'Components/ShiftBlock',
  component: ShiftBlock,
};
export default meta;

type Story = StoryObj<typeof ShiftBlock>;

const baseShift = {
  id: 'shift-1',
  restaurantId: 'rest-1',
  companyId: 'company-1',
  staffId: 'staff-1',
  draftBatchId: null,
  publishedAt: '2026-09-01T00:00:00.000Z',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
};

export const Manual: Story = {
  args: {
    shift: {
      ...baseShift,
      startTime: '2026-09-14T09:00:00.000Z',
      endTime: '2026-09-14T17:00:00.000Z',
      source: 'MANUAL' as const,
    } as unknown as ShiftResponseDto,
    staffName: 'Alex Rivera',
  },
};

export const AIGenerated: Story = {
  args: {
    shift: {
      ...baseShift,
      startTime: '2026-09-15T10:00:00.000Z',
      endTime: '2026-09-15T18:00:00.000Z',
      source: 'AI_GENERATED' as const,
    } as unknown as ShiftResponseDto,
    staffName: 'Jordan Smith',
  },
};

export const WithClickHandler: Story = {
  args: {
    shift: {
      ...baseShift,
      startTime: '2026-09-16T08:00:00.000Z',
      endTime: '2026-09-16T16:00:00.000Z',
      source: 'MANUAL' as const,
    } as unknown as ShiftResponseDto,
    staffName: 'Casey Johnson',
    onClick: () => alert('Shift clicked!'),
  },
};
