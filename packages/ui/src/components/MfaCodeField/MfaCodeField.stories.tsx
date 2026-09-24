import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { MfaCodeField, MfaCodeMode } from './MfaCodeField';

const meta: Meta<typeof MfaCodeField> = {
  title: 'Components/MfaCodeField',
  component: MfaCodeField,
};
export default meta;

type Story = StoryObj<typeof MfaCodeField>;

function Interactive() {
  const [mode, setMode] = useState<MfaCodeMode>('totp');
  const [value, setValue] = useState('');
  return (
    <MfaCodeField
      mode={mode}
      value={value}
      onChange={setValue}
      onToggleMode={() => setMode((m) => (m === 'totp' ? 'recovery' : 'totp'))}
    />
  );
}

export const Totp: Story = { render: () => <Interactive /> };
export const WithError: Story = {
  args: {
    mode: 'totp',
    value: '12',
    error: 'code must be a 6-digit numeric TOTP code',
    onChange: () => {},
    onToggleMode: () => {},
  },
};
