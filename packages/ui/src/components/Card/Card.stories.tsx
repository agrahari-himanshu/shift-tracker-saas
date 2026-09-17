import type { Meta, StoryObj } from '@storybook/react';
import { Typography } from '@mui/material';
import { Card } from './Card';

const meta: Meta<typeof Card> = {
  title: 'Components/Card',
  component: Card,
  argTypes: {
    maxWidthUnits: { control: 'number' },
  },
};
export default meta;

type Story = StoryObj<typeof Card>;

export const Default: Story = {
  args: {
    children: (
      <>
        <Typography variant="subtitle1">Card title</Typography>
        <Typography variant="body2">Generic domain-free surface for grouping content.</Typography>
      </>
    ),
  },
};

export const NarrowerWidth: Story = {
  args: {
    maxWidthUnits: 30,
    children: <Typography variant="body2">A narrower card via `maxWidthUnits`.</Typography>,
  },
};
