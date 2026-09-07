import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, ConfirmDialog, DataTable, DataTableColumn, useDisclosure } from '@shift-tracker/ui';
import type { TeamMemberResponseDto } from '@shift-tracker/types';
import { useTeamManagement } from '../../hooks/useTeamManagement';
import { InviteFormDialog } from '../../components/InviteFormDialog';
import { TeamMemberRow } from '../../components/TeamMemberRow';
import { Header, Root } from './TeamManagementView.styles';

export interface TeamManagementViewProps {
  companyId: string;
}

/**
 * US-F1.5 (OWNER-only, narrowed this phase) — calls `useTeamManagement(companyId)`,
 * renders a `DataTable` of `TeamMemberRow`s + revoke action behind `ConfirmDialog`.
 * Owns only local UI state (which dialog is open, which member is pending revoke) —
 * all `CompanyMembership` domain state lives in the composed hook.
 */
export function TeamManagementView({ companyId }: TeamManagementViewProps) {
  const { members, isLoading, invite, revoke, canRevoke } = useTeamManagement(companyId);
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
        rows={members}
        getRowKey={(member) => member.id}
        emptyMessage={isLoading ? 'Loading…' : 'No team members yet.'}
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
