import type { Meta, StoryObj } from '@storybook/react';
import { StatTile } from './StatTile';

const meta: Meta<typeof StatTile> = {
  title: 'Components/StatTile',
  component: StatTile,
};
export default meta;

type Story = StoryObj<typeof StatTile>;

export const Default: Story = { args: { label: 'Open shifts', value: 12 } };
export const ZeroValue: Story = { args: { label: 'Pending corrections', value: 0 } };
