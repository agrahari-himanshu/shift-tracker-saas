import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '../Button';
import { EmptyState } from './EmptyState';

const meta: Meta<typeof EmptyState> = {
  title: 'Components/EmptyState',
  component: EmptyState,
};
export default meta;

type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {
  args: {
    title: 'No shifts yet',
    description: 'Shifts you publish will show up here.',
  },
};

export const WithAction: Story = {
  args: {
    title: 'No staff yet',
    description: 'Add your first staff member to start scheduling shifts.',
    action: (
      <Button variant="contained" onClick={() => {}}>
        Add staff
      </Button>
    ),
  },
};

export const TitleOnly: Story = {
  args: {
    title: 'No results',
  },
};
