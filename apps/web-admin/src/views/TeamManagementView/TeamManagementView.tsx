import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import {
  Button,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  DataTableFilterDef,
  useDisclosure,
  useTableFilters,
} from '@shift-tracker/ui';
import type { TeamMemberResponseDto } from '@shift-tracker/types';
import { useTeamManagement } from '../../hooks/useTeamManagement';
import { InviteFormDialog } from '../../components/InviteFormDialog';
import { TeamMemberRow } from '../../components/TeamMemberRow';
import { Header, Root } from './TeamManagementView.styles';

export interface TeamManagementViewProps {
  companyId: string;
}

/**
 * Search filter over email/role — the only column is `render`-only
 * (`TeamMemberRow`), so `matches` reads the DTO directly rather than a
 * column key, per `DataTableFilterDef`'s documented "not derived from a
 * column key" case (frontend TDD §7.2 revision note, 2026-09-24).
 */
const TEAM_SEARCH_FILTERS: DataTableFilterDef<TeamMemberResponseDto>[] = [
  {
    key: 'q',
    kind: 'search',
    label: 'Search team',
    placeholder: 'Search by email or role…',
    matches: (member, value) => {
      const needle = value.toLowerCase();
      return member.email.toLowerCase().includes(needle) || member.role.toLowerCase().includes(needle);
    },
  },
];

/**
 * US-F1.5 (OWNER-only, narrowed this phase) — calls `useTeamManagement(companyId)`,
 * renders a `DataTable` of `TeamMemberRow`s + revoke action behind `ConfirmDialog`.
 * Owns only local UI state (which dialog is open, which member is pending revoke) —
 * all `CompanyMembership` domain state lives in the composed hook.
 */
export function TeamManagementView({ companyId }: TeamManagementViewProps) {
  const { members, isLoading, invite, revoke, canRevoke } = useTeamManagement(companyId);
  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    members,
    TEAM_SEARCH_FILTERS,
  );
  const inviteDialog = useDisclosure();
  const [isInviting, setIsInviting] = useState(false);
  const [revokingMemberId, setRevokingMemberId] = useState<string | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const handleInvite = useCallback(
    async (body: Parameters<typeof invite>[0]) => {
      setIsInviting(true);
      try {
        await invite(body);
        inviteDialog.close();
      } finally {
        setIsInviting(false);
      }
    },
    [invite, inviteDialog],
  );

  const handleConfirmRevoke = useCallback(async () => {
    if (!revokingMemberId) return;
    setIsRevoking(true);
    try {
      await revoke(revokingMemberId);
      setRevokingMemberId(null);
    } finally {
      setIsRevoking(false);
    }
  }, [revoke, revokingMemberId]);

  const columns: DataTableColumn<TeamMemberResponseDto>[] = useMemo(
    () => [
      {
        key: 'email',
        label: 'Member',
        render: (member) => (
          <TeamMemberRow member={member} canRevoke={canRevoke(member.id)} onRevoke={setRevokingMemberId} />
        ),
      },
    ],
    [canRevoke],
  );

  return (
    <Root>
      <Header>
        <Typography variant="h6">Team</Typography>
        <Button variant="contained" onClick={inviteDialog.open}>
          Invite
        </Button>
      </Header>

      <DataTable
        columns={columns}
        rows={filteredRows}
        getRowKey={(member) => member.id}
        emptyMessage={isLoading ? 'Loading…' : 'No team members yet.'}
        filters={TEAM_SEARCH_FILTERS}
        filterValues={filterValues}
        onFilterChange={setFilterValue}
        onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
      />

      <InviteFormDialog open={inviteDialog.isOpen} isSubmitting={isInviting} onSubmit={handleInvite} onClose={inviteDialog.close} />

      <ConfirmDialog
        open={Boolean(revokingMemberId)}
        title="Revoke access"
        description="This removes their co-owner access to the company. This cannot be undone."
        confirmLabel="Revoke"
        confirmColor="error"
        isConfirming={isRevoking}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setRevokingMemberId(null)}
      />
    </Root>
  );
}
