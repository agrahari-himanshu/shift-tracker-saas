import type { Meta, StoryObj } from '@storybook/react';
import { ShiftSourceBadge } from './ShiftSourceBadge';

const meta: Meta<typeof ShiftSourceBadge> = {
  title: 'Components/ShiftSourceBadge',
  component: ShiftSourceBadge,
};
export default meta;

type Story = StoryObj<typeof ShiftSourceBadge>;

export const Manual: Story = { args: { source: 'MANUAL' } };
export const AIGenerated: Story = { args: { source: 'AI_GENERATED' } };
