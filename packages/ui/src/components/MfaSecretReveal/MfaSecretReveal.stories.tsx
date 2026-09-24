import type { Meta, StoryObj } from '@storybook/react';
import { MfaSecretReveal } from './MfaSecretReveal';

const meta: Meta<typeof MfaSecretReveal> = {
  title: 'Components/MfaSecretReveal',
  component: MfaSecretReveal,
};
export default meta;

type Story = StoryObj<typeof MfaSecretReveal>;

export const Default: Story = { args: { secret: 'JBSWY3DPEHPK3PXP' } };
