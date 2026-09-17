import { useCallback, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, ConfirmDialog, useToast } from '@shift-tracker/ui';
import { useDeviceManagement } from '../../hooks/useDeviceManagement';
import { DeviceCard } from '../../components/DeviceCard';
import { EnrollmentCodeDisplay } from '../../components/EnrollmentCodeDisplay';
import { DeviceList, Header, Root } from './DeviceManagementView.styles';

export interface DeviceManagementViewProps {
  restaurantId: string;
}

/**
 * Composes `DeviceCard`s + `EnrollmentCodeDisplay` + a "Generate Code" trigger
 * around `useDeviceManagement(restaurantId)`. Owns only local UI state (which
 * device is pending revoke, whether generation is in flight) — all `Device`
 * domain state lives in the composed hook, mirroring `TeamManagementView`.
 */
export function DeviceManagementView({ restaurantId }: DeviceManagementViewProps) {
  const { devices, isLoading, enrollmentCode, generateCode, clearCode, revoke } =
    useDeviceManagement(restaurantId);
  const [isGenerating, setIsGenerating] = useState(false);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);
  const toast = useToast();

  const handleGenerateCode = useCallback(async () => {
    setIsGenerating(true);
    try {
      await generateCode();
    } catch {
      toast.show('Failed to generate enrollment code', 'error');
    } finally {
      setIsGenerating(false);
    }
  }, [generateCode, toast]);

  const handleConfirmRevoke = useCallback(async () => {
    if (!revokingDeviceId) return;
    setIsRevoking(true);
    try {
      await revoke(revokingDeviceId);
      setRevokingDeviceId(null);
    } catch {
      toast.show('Failed to revoke device', 'error');
    } finally {
      setIsRevoking(false);
    }
  }, [revoke, revokingDeviceId, toast]);

  return (
    <Root>
      <Header>
        <Typography variant="h6">Devices</Typography>
        <Button variant="contained" isLoading={isGenerating} onClick={handleGenerateCode}>
          Generate Code
        </Button>
      </Header>

      {enrollmentCode ? (
        // `EnrollmentCodeResponseDto.expiresAt` is typed `Date` (class-transformer's
        // DTO shape), but arrives over the wire as an ISO string (JSON has no Date
        // type) — same wire/type gap `RestaurantResponseDto.createdAt` already has
        // elsewhere in this codebase. `useCountdown` wants the ISO string form.
        <EnrollmentCodeDisplay
          code={enrollmentCode.code}
          expiresAt={String(enrollmentCode.expiresAt)}
          onExpire={clearCode}
        />
      ) : null}

      <DeviceList>
        {isLoading && devices.length === 0 ? <Typography variant="body2">Loading…</Typography> : null}
        {!isLoading && devices.length === 0 ? (
          <Typography variant="body2">No devices enrolled yet.</Typography>
        ) : null}
        {devices.map((device) => (
          <DeviceCard key={device.id} device={device} onRevoke={setRevokingDeviceId} />
        ))}
      </DeviceList>

      <ConfirmDialog
        open={Boolean(revokingDeviceId)}
        title="Revoke device"
        description="This device will no longer be able to clock staff in or out. This cannot be undone."
        confirmLabel="Revoke"
        confirmColor="error"
        isConfirming={isRevoking}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setRevokingDeviceId(null)}
      />
    </Root>
  );
}
