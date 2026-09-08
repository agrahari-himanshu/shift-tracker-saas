import type { Meta, StoryObj } from '@storybook/react';
import { AppHeader } from './AppHeader';

const meta: Meta<typeof AppHeader> = {
  component: AppHeader,
};

export default meta;
type Story = StoryObj<typeof AppHeader>;

const navItems = [
  { key: 'dashboard', label: 'Dashboard', href: '/', isActive: true },
  { key: 'team', label: 'Team', href: '/companies/c1/team' },
  { key: 'restaurants', label: 'Restaurants', href: '/companies/c1/restaurants' },
];

export const Default: Story = {
  args: {
    title: 'Shift Tracker',
    navItems,
    actions: <button type="button">Logout</button>,
  },
};

export const NoNav: Story = {
  args: {
    title: 'Shift Tracker',
    actions: <button type="button">Logout</button>,
  },
};
