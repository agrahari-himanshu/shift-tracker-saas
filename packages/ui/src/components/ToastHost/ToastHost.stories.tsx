import type { Meta, StoryObj } from '@storybook/react';
import { useEffect } from 'react';
import { toastStore } from '../../hooks/useToast/toastStore';
import { ToastHost } from './ToastHost';

const meta: Meta<typeof ToastHost> = {
  title: 'Components/ToastHost',
  component: ToastHost,
};
export default meta;

type Story = StoryObj<typeof ToastHost>;

// ToastHost has no props — it renders whatever's currently in the shared
// `toastStore` (frontend TDD §3.1/§4.1). Stories push a toast into the store
// on mount, the same way `ToastHost.test.tsx` drives it, since there's no
// prop surface to set via `args`.
export const Success: Story = {
  render: () => {
    useEffect(() => {
      toastStore.show('Shift published', 'success');
      return () => toastStore.getSnapshot().forEach((toast) => toastStore.dismiss(toast.id));
    }, []);
    return <ToastHost />;
  },
};

export const Error: Story = {
  render: () => {
    useEffect(() => {
      toastStore.show('Failed to save changes', 'error');
      return () => toastStore.getSnapshot().forEach((toast) => toastStore.dismiss(toast.id));
    }, []);
    return <ToastHost />;
  },
};

export const Info: Story = {
  render: () => {
    useEffect(() => {
      toastStore.show('Schedule draft is generating…', 'info');
      return () => toastStore.getSnapshot().forEach((toast) => toastStore.dismiss(toast.id));
    }, []);
    return <ToastHost />;
  },
};
