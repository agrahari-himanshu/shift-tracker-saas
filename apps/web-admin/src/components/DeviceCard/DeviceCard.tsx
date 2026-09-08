import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button, StatusBadge } from '@shift-tracker/ui';
import type { DeviceResponseDto } from '@shift-tracker/types';
import { Details, Root } from './DeviceCard.styles';

export interface DeviceCardProps {
  device: DeviceResponseDto;
  onRevoke: (deviceId: string) => void;
}

/**
 * Pure — one enrolled kiosk device: id, enrollment date, last-seen time, and a
 * revoke action. `DeviceResponseDto` (TDD §13) has no human-readable label field
 * — the id is the only stable identifier a manager has for "which kiosk is
 * this," so it's shown directly rather than invented client-side. No fetching,
 * no context — revocation is a callback prop, same pattern as `TeamMemberRow`.
 */
export const DeviceCard = memo(function DeviceCard({ device, onRevoke }: DeviceCardProps) {
  const isRevoked = Boolean(device.revokedAt);

  return (
    <Root>
      <Details>
        <Typography variant="subtitle1">Device {device.id}</Typography>
        <Typography variant="body2" color="text.secondary">
          Enrolled {String(device.createdAt)}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Last seen {device.lastSeenAt ? String(device.lastSeenAt) : 'Never'}
        </Typography>
      </Details>
      {isRevoked ? (
        <StatusBadge label="Revoked" color="error" />
      ) : (
        <Button variant="text" color="error" onClick={() => onRevoke(device.id)}>
          Revoke
        </Button>
      )}
    </Root>
  );
});
