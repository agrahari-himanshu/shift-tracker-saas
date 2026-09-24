import type { Meta, StoryObj } from '@storybook/react';
import { AppErrorBoundary } from './AppErrorBoundary';

const meta: Meta<typeof AppErrorBoundary> = {
  title: 'Components/AppErrorBoundary',
  component: AppErrorBoundary,
};
export default meta;

type Story = StoryObj<typeof AppErrorBoundary>;

/**
 * Forces a child to throw during render so the fallback UI renders in
 * Storybook — this doubles as the visual-regression baseline for the
 * fallback (frontend TDD §8: "Storybook stories double as visual-regression
 * baseline" for pure components).
 */
function ThrowingChild(): never {
  throw new Error('Simulated render error for AppErrorBoundary story');
}

export const Fallback: Story = {
  args: {
    appName: 'web-admin',
    releaseHash: 'storybook',
    onReport: async () => undefined,
    children: <ThrowingChild />,
  },
};

export const CustomMessage: Story = {
  args: {
    appName: 'web-kiosk',
    releaseHash: 'storybook',
    fallbackTitle: 'Kiosk unavailable',
    fallbackDescription: 'Ask your manager to restart this device.',
    onReport: async () => undefined,
    children: <ThrowingChild />,
  },
};
