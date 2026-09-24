import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { SearchField } from './SearchField';

const meta: Meta<typeof SearchField> = {
  title: 'Components/SearchField',
  component: SearchField,
};
export default meta;

type Story = StoryObj<typeof SearchField>;

export const Empty: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <SearchField label="Search staff" value={value} onChange={setValue} placeholder="Search by name…" />
    );
  },
};

/** Once there's a value, the trailing clear button appears. */
export const FilledWithClear: Story = {
  render: () => {
    const [value, setValue] = useState('smith');
    return <SearchField label="Search staff" value={value} onChange={setValue} />;
  },
};

export const Disabled: Story = {
  render: () => <SearchField label="Search staff" value="" onChange={() => {}} disabled />,
};
