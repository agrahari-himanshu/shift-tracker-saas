import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button, StatusBadge } from '@shift-tracker/ui';
import type { TeamMemberResponseDto } from '@shift-tracker/types';
import { Root } from './TeamMemberRow.styles';

export interface TeamMemberRowProps {
  member: TeamMemberResponseDto;
  /** False when this row is the sole remaining OWNER (TDD §6.5's last-owner guard). */
  canRevoke: boolean;
  onRevoke: (membershipId: string) => void;
}

/**
 * Co-owner row with a revoke action (frontend TDD §3.2). Revocation is a callback
 * prop — this component never calls the API directly, mirroring `DeviceCard`'s
 * pattern.
 */
export const TeamMemberRow = memo(function TeamMemberRow({ member, canRevoke, onRevoke }: TeamMemberRowProps) {
  return (
    <Root>
      <Typography variant="body2">{member.email}</Typography>
      <StatusBadge label={member.role} color="info" />
      {canRevoke ? (
        <Button variant="text" color="error" onClick={() => onRevoke(member.id)}>
          Revoke
        </Button>
      ) : null}
    </Root>
  );
});
