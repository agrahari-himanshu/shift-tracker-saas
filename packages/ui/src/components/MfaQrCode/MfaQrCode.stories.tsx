import type { Meta, StoryObj } from '@storybook/react';
import { MfaQrCode } from './MfaQrCode';

const meta: Meta<typeof MfaQrCode> = {
  title: 'Components/MfaQrCode',
  component: MfaQrCode,
};
export default meta;

type Story = StoryObj<typeof MfaQrCode>;

export const Default: Story = {
  args: {
    otpauthUri:
      'otpauth://totp/ShiftTracker:owner%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=ShiftTracker',
  },
};
