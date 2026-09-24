import type { Meta, StoryObj } from '@storybook/react';
import { MfaRecoveryCodesReveal } from './MfaRecoveryCodesReveal';

const meta: Meta<typeof MfaRecoveryCodesReveal> = {
  title: 'Components/MfaRecoveryCodesReveal',
  component: MfaRecoveryCodesReveal,
};
export default meta;

type Story = StoryObj<typeof MfaRecoveryCodesReveal>;

export const Default: Story = {
  args: {
    recoveryCodes: [
      'a1b2-c3d4',
      'e5f6-g7h8',
      'i9j0-k1l2',
      'm3n4-o5p6',
      'q7r8-s9t0',
      'u1v2-w3x4',
    ],
  },
};
