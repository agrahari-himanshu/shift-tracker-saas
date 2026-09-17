import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { DatePickerInput } from './DatePickerInput';

const meta: Meta<typeof DatePickerInput> = {
  title: 'Components/DatePickerInput',
  component: DatePickerInput,
};
export default meta;

type Story = StoryObj<typeof DatePickerInput>;

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState('2026-09-14');
    return <DatePickerInput label="Shift date" value={value} onChange={setValue} />;
  },
};

export const WithError: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <DatePickerInput label="Shift date" value={value} onChange={setValue} error="Shift date is required" />
    );
  },
};

export const Disabled: Story = {
  render: () => {
    const [value] = useState('2026-09-14');
    return <DatePickerInput label="Shift date" value={value} onChange={() => {}} disabled />;
  },
};
