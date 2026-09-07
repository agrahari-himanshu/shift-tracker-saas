import { useState } from 'react';
import createContainer from 'constate';
import type { TeamMemberResponseDto } from '@shift-tracker/types';

/**
 * Raw context (frontend TDD §4.2) — state only. No WS subscription: team
 * membership changes only through this tab's own invite/revoke actions this
 * phase (no realtime event for `CompanyMembership` in TDD §10's catalog), so
 * `useTeamManagement` refetches after its own mutations rather than on a
 * subscription.
 */
function useTeamContextValue() {
  const [members, setMembers] = useState<TeamMemberResponseDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  return { members, setMembers, isLoading, setIsLoading };
}

export const [TeamProvider, useTeamContext] = createContainer(useTeamContextValue);
