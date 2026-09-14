import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { ToggleButtonGroup, ToggleOption } from './ToggleButtonGroup';

const meta: Meta<typeof ToggleButtonGroup> = {
  title: 'Components/ToggleButtonGroup',
  component: ToggleButtonGroup,
};
export default meta;

type Story = StoryObj<typeof ToggleButtonGroup>;

// ToggleButtonGroup only supports exclusive single-select (frontend TDD
// §3.2's PayrollPolicyForm company/restaurant scope toggle) — there is no
// `multiple`/multi-select prop on the component's API, so no multi-select
// story is written here.
const scopeOptions: ToggleOption[] = [
  { value: 'COMPANY', label: 'Company' },
  { value: 'RESTAURANT', label: 'Restaurant' },
];

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState('COMPANY');
    return <ToggleButtonGroup value={value} options={scopeOptions} onChange={setValue} />;
  },
};

export const RestaurantSelected: Story = {
  render: () => {
    const [value, setValue] = useState('RESTAURANT');
    return <ToggleButtonGroup value={value} options={scopeOptions} onChange={setValue} />;
  },
};

export const Disabled: Story = {
  render: () => {
    const [value] = useState('COMPANY');
    return <ToggleButtonGroup value={value} options={scopeOptions} onChange={() => {}} disabled />;
  },
};
