import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '@shift-tracker/ui';
import { TeamProvider } from '../../contexts/TeamContext';
import { TeamManagementView } from './TeamManagementView';
import { teamService } from '../../services/teamService';

vi.mock('../../services/teamService', () => ({
  teamService: {
    listMembers: vi.fn(),
    invite: vi.fn(),
    revokeMember: vi.fn(),
  },
}));

const members = [
  { id: 'm1', userId: 'u1', email: 'owner1@acme.com', role: 'OWNER' as const, createdAt: '2026-01-01' },
  { id: 'm2', userId: 'u2', email: 'owner2@acme.com', role: 'OWNER' as const, createdAt: '2026-01-02' },
];

const envelope = (items: typeof members) => ({ items, total: items.length, page: 1, pageSize: 20 });

const renderView = () =>
  render(
    <ThemeProvider theme={theme}>
      <TeamProvider>
        <TeamManagementView companyId="c1" />
      </TeamProvider>
    </ThemeProvider>,
  );

describe('TeamManagementView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a row per fetched member', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    renderView();
    expect(await screen.findByText('owner1@acme.com')).toBeInTheDocument();
    expect(screen.getByText('owner2@acme.com')).toBeInTheDocument();
  });

  it('opens the InviteFormDialog when "Invite" is clicked, narrowed to email only', async () => {
    const user = userEvent.setup();
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    renderView();
    await screen.findByText('owner1@acme.com');

    await user.click(screen.getByRole('button', { name: /invite/i }));
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
  });

  it('revoking a member opens a ConfirmDialog, then calls the service on confirm', async () => {
    const user = userEvent.setup();
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    (teamService.revokeMember as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    renderView();
    await screen.findByText('owner2@acme.com');

    const revokeButtons = screen.getAllByRole('button', { name: /revoke/i });
    await user.click(revokeButtons[1]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /revoke/i }));
    await waitFor(() => expect(teamService.revokeMember).toHaveBeenCalledWith('c1', 'm2'));
  });

  it('hides the revoke action for the sole remaining owner', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope([members[0]]));
    renderView();
    await screen.findByText('owner1@acme.com');
    expect(screen.queryByRole('button', { name: /revoke/i })).not.toBeInTheDocument();
  });
});
