import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button, StatusBadge, Tooltip } from '@shift-tracker/ui';
import type { TimeLogResponseDto } from '@shift-tracker/types';
import {
  ActionsGroup,
  IdentityGroup,
  MetricsGroup,
  NameStack,
  PolicySnapshotJson,
  PolicyToggleLabel,
  Root,
  StaffName,
} from './TimeLogRow.styles';

export interface TimeLogRowProps {
  timeLog: TimeLogResponseDto;
  staffName: string;
  onCorrect: (timeLogId: string) => void;
}

/**
 * Pure component (frontend TDD §3) — single-column-cell row content for the
 * `TimeLogsEditorView`'s `DataTable`, mirroring `CompanyRow`/`FeatureFlagRow`'s
 * shape. No context, no fetching — `onCorrect` is a callback prop; this never
 * calls `timeLogService` directly.
 *
 * Renders `paidMinutes`/`breakMinutes` plus a `Tooltip`-based expander over
 * `adjustmentPolicySnapshot` (the JSON payroll-policy snapshot captured at
 * clock-out) — a read-only viewer, not an editor; `adjustmentPolicySnapshot`
 * is never itself submitted back through a correction.
 */
export const TimeLogRow = memo(function TimeLogRow({ timeLog, staffName, onCorrect }: TimeLogRowProps) {
  const isAbandoned = timeLog.abandonedAlertSentAt !== null && timeLog.clockOutAt === null;

  return (
    <Root>
      <IdentityGroup>
        <NameStack>
          <StaffName variant="body2">{staffName}</StaffName>
          <Typography variant="caption" color="text.secondary">
            {new Date(timeLog.clockInAt).toLocaleString()} —{' '}
            {timeLog.clockOutAt ? new Date(timeLog.clockOutAt).toLocaleString() : 'open'}
          </Typography>
        </NameStack>
        {isAbandoned ? <StatusBadge label="Abandoned" color="error" /> : null}
      </IdentityGroup>

      <MetricsGroup>
        <Typography variant="body2">
          {timeLog.paidMinutes != null ? `${timeLog.paidMinutes} min paid` : 'Not yet computed'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {timeLog.breakMinutes != null ? `${timeLog.breakMinutes} min break` : 'No break recorded'}
        </Typography>
        {timeLog.adjustmentPolicySnapshot ? (
          <Tooltip
            title={<PolicySnapshotJson>{JSON.stringify(timeLog.adjustmentPolicySnapshot, null, 2)}</PolicySnapshotJson>}
            trigger="click"
          >
            <PolicyToggleLabel variant="caption">
              Policy snapshot
            </PolicyToggleLabel>
          </Tooltip>
        ) : null}
      </MetricsGroup>

      <ActionsGroup>
        <Button variant="text" onClick={() => onCorrect(timeLog.id)}>
          Correct
        </Button>
      </ActionsGroup>
    </Root>
  );
});
