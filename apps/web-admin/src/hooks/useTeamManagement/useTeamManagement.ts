import { useCallback, useEffect } from 'react';
import type { InviteRequestDto } from '@shift-tracker/types';
import { useTeamContext } from '../../contexts/TeamContext';
import { teamService } from '../../services/teamService';

/**
 * Composed hook (frontend TDD §4.2) — owns fetch-on-mount and the invite/revoke
 * round trip for `CompanyMembership` (TDD §6.4–§6.5). The one hook owning both
 * directions of the same relationship, per frontend TDD §4.2's table, rather
 * than an invite hook and a separate revoke hook that could drift.
 */
export function useTeamManagement(companyId: string) {
  const { members, setMembers, isLoading, setIsLoading } = useTeamContext();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await teamService.listMembers(companyId);
      setMembers(result.items);
    } finally {
      setIsLoading(false);
    }
  }, [companyId, setIsLoading, setMembers]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const invite = useCallback(
    async (body: InviteRequestDto) => {
      await teamService.invite(companyId, body);
      await refetch();
    },
    [companyId, refetch],
  );

  const revoke = useCallback(
    async (membershipId: string) => {
      await teamService.revokeMember(companyId, membershipId);
      await refetch();
    },
    [companyId, refetch],
  );

  const ownerCount = members.filter((member) => member.role === 'OWNER').length;

  /** Mirrors TDD §6.5's server-side `LastOwnerCannotBeRemovedException` guard. */
  const canRevoke = useCallback(
    (membershipId: string) => {
      const member = members.find((m) => m.id === membershipId);
      if (!member) return false;
      if (member.role === 'OWNER' && ownerCount <= 1) return false;
      return true;
    },
    [members, ownerCount],
  );

  return { members, isLoading, invite, revoke, canRevoke, refetch };
}
