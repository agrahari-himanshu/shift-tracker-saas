import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { TeamProvider } from '../../contexts/TeamContext';
import { useTeamManagement } from './useTeamManagement';
import { teamService } from '../../services/teamService';

vi.mock('../../services/teamService', () => ({
  teamService: {
    listMembers: vi.fn(),
    invite: vi.fn(),
    revokeMember: vi.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => <TeamProvider>{children}</TeamProvider>;

const members = [
  { id: 'm1', userId: 'u1', email: 'owner1@acme.com', role: 'OWNER' as const, createdAt: '2026-01-01' },
  { id: 'm2', userId: 'u2', email: 'owner2@acme.com', role: 'OWNER' as const, createdAt: '2026-01-02' },
];

const envelope = (items: typeof members) => ({ items, total: items.length, page: 1, pageSize: 20 });

describe('useTeamManagement', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches members on mount', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    const { result } = renderHook(() => useTeamManagement('c1'), { wrapper });

    await waitFor(() => expect(result.current.members).toHaveLength(2));
    expect(teamService.listMembers).toHaveBeenCalledWith('c1');
  });

  it('invite() calls the service and refetches members', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    (teamService.invite as ReturnType<typeof vi.fn>).mockResolvedValue({});
    const { result } = renderHook(() => useTeamManagement('c1'), { wrapper });
    await waitFor(() => expect(result.current.members).toHaveLength(2));

    await act(async () => {
      await result.current.invite({ invitedEmail: 'new@acme.com', role: 'OWNER' });
    });

    expect(teamService.invite).toHaveBeenCalledWith('c1', { invitedEmail: 'new@acme.com', role: 'OWNER' });
    expect(teamService.listMembers).toHaveBeenCalledTimes(2);
  });

  it('revoke() calls the service and refetches members', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    (teamService.revokeMember as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const { result } = renderHook(() => useTeamManagement('c1'), { wrapper });
    await waitFor(() => expect(result.current.members).toHaveLength(2));

    await act(async () => {
      await result.current.revoke('m2');
    });

    expect(teamService.revokeMember).toHaveBeenCalledWith('c1', 'm2');
    expect(teamService.listMembers).toHaveBeenCalledTimes(2);
  });

  it('canRevoke(id) is false for the sole remaining OWNER (TDD §6.5 last-owner guard)', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope([members[0]]));
    const { result } = renderHook(() => useTeamManagement('c1'), { wrapper });
    await waitFor(() => expect(result.current.members).toHaveLength(1));

    expect(result.current.canRevoke('m1')).toBe(false);
  });

  it('canRevoke(id) is true when more than one OWNER exists', async () => {
    (teamService.listMembers as ReturnType<typeof vi.fn>).mockResolvedValue(envelope(members));
    const { result } = renderHook(() => useTeamManagement('c1'), { wrapper });
    await waitFor(() => expect(result.current.members).toHaveLength(2));

    expect(result.current.canRevoke('m1')).toBe(true);
    expect(result.current.canRevoke('m2')).toBe(true);
  });
});
