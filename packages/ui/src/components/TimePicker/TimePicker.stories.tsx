import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { TimePicker } from './TimePicker';

const meta: Meta<typeof TimePicker> = {
  title: 'Components/TimePicker',
  component: TimePicker,
};
export default meta;

type Story = StoryObj<typeof TimePicker>;

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState('09:00');
    return <TimePicker label="Start time" value={value} onChange={setValue} />;
  },
};

export const WithError: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return <TimePicker label="Start time" value={value} onChange={setValue} error="Start time is required" />;
  },
};

export const Disabled: Story = {
  render: () => {
    const [value] = useState('17:30');
    return <TimePicker label="End time" value={value} onChange={() => {}} disabled />;
  },
};
