import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '../Button';
import { AppHeader } from '../AppHeader';
import { Typography } from '@mui/material';
import { AppShell } from './AppShell';

const meta: Meta<typeof AppShell> = {
  title: 'Components/AppShell',
  component: AppShell,
};
export default meta;

type Story = StoryObj<typeof AppShell>;

// Mirrors apps/web-admin's AdminShellView composition: an `AppHeader` built
// at the View layer (nav items + logout action) passed in as `header`, with
// page content as `children` — `AppShell` itself never builds this.
const navItems = [
  { key: 'dashboard', label: 'Dashboard', href: '/', isActive: true },
  { key: 'team', label: 'Team', href: '/companies/c1/team' },
  { key: 'restaurants', label: 'Restaurants', href: '/companies/c1/restaurants' },
  { key: 'payroll-policy', label: 'Payroll Policy', href: '/companies/c1/payroll-policy' },
];

export const Default: Story = {
  args: {
    header: (
      <AppHeader
        title="Acme Restaurants"
        navItems={navItems}
        actions={
          <Button variant="text" onClick={() => {}}>
            Logout
          </Button>
        }
      />
    ),
    children: <Typography variant="body1">Page content renders here.</Typography>,
  },
};

export const NoHeader: Story = {
  args: {
    header: undefined,
    children: <Typography variant="body1">Unauthenticated content — no header slot rendered.</Typography>,
  },
};
