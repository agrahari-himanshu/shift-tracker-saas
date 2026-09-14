import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Dropdown, DropdownOption } from './Dropdown';

const meta: Meta<typeof Dropdown> = {
  title: 'Components/Dropdown',
  component: Dropdown,
};
export default meta;

type Story = StoryObj<typeof Dropdown>;

const options: DropdownOption[] = [
  { value: 'UP', label: 'Round up' },
  { value: 'DOWN', label: 'Round down' },
  { value: 'NEAREST', label: 'Round to nearest' },
];

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState('UP');
    return <Dropdown label="Rounding direction" value={value} options={options} onChange={setValue as (v: string | string[]) => void} />;
  },
};

export const EmptySelection: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return <Dropdown label="Rounding direction" value={value} options={options} onChange={setValue as (v: string | string[]) => void} />;
  },
};

export const MultiSelect: Story = {
  render: () => {
    const [value, setValue] = useState<string[]>(['UP', 'NEAREST']);
    return (
      <Dropdown
        label="Rounding directions"
        value={value}
        options={options}
        multiple
        onChange={(next) => setValue(next as string[])}
      />
    );
  },
};

export const Disabled: Story = {
  render: () => {
    const [value] = useState('UP');
    return <Dropdown label="Rounding direction" value={value} options={options} onChange={() => {}} disabled />;
  },
};
