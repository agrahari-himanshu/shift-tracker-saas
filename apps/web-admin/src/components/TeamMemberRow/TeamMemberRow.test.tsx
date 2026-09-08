import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { TeamMemberRow } from './TeamMemberRow';

const member = {
  id: 'm1',
  userId: 'u1',
  companyId: 'c1',
  email: 'owner@acme.com',
  role: 'OWNER' as const,
  createdAt: new Date('2026-01-01'),
};

const renderWithTheme = (component: React.ReactNode) => render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);

describe('TeamMemberRow', () => {
  it('renders the member email and role', () => {
    renderWithTheme(<TeamMemberRow member={member} onRevoke={vi.fn()} canRevoke />);
    expect(screen.getByText('owner@acme.com')).toBeInTheDocument();
    expect(screen.getByText('OWNER')).toBeInTheDocument();
  });

  it('calls onRevoke with the membership id when clicked', async () => {
    const user = userEvent.setup();
    const onRevoke = vi.fn();
    renderWithTheme(<TeamMemberRow member={member} onRevoke={onRevoke} canRevoke />);
    await user.click(screen.getByRole('button', { name: /revoke/i }));
    expect(onRevoke).toHaveBeenCalledWith('m1');
  });

  it('hides the revoke action when canRevoke is false (last-owner guard)', () => {
    renderWithTheme(<TeamMemberRow member={member} onRevoke={vi.fn()} canRevoke={false} />);
    expect(screen.queryByRole('button', { name: /revoke/i })).not.toBeInTheDocument();
  });
});
