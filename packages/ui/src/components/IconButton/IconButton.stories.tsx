import type { Meta, StoryObj } from '@storybook/react';
import CloseIcon from '@mui/icons-material/Close';
import { IconButton } from './IconButton';

const meta: Meta<typeof IconButton> = {
  component: IconButton,
};

export default meta;
type Story = StoryObj<typeof IconButton>;

export const Default: Story = {
  args: {
    'aria-label': 'Close',
    children: <CloseIcon />,
  },
};

export const Disabled: Story = {
  args: {
    'aria-label': 'Close',
    children: <CloseIcon />,
    disabled: true,
  },
};
