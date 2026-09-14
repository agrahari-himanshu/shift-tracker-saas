import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { DataTable, DataTableColumn, Loader, useDisclosure, useToast } from '@shift-tracker/ui';
import type { TimeLogResponseDto } from '@shift-tracker/types';
import { useTimeTracking } from '../../hooks/useTimeTracking';
import { useStaffManagement } from '../../hooks/useStaffManagement';
import { TimeLogRow } from '../../components/TimeLogRow';
import { TimeLogCorrectionDialog } from '../../components/TimeLogCorrectionDialog';
import type { TimeLogCorrectionFormValues } from '../../components/TimeLogCorrectionDialog';
import { AbandonedShiftBanner } from '../../components/AbandonedShiftBanner';
import { Header, Root } from './TimeLogsEditorView.styles';

export interface TimeLogsEditorViewProps {
  restaurantId: string;
}

/**
 * Composes `useTimeTracking(restaurantId)` (the one composed hook per frontend
 * TDD §5) and `useStaffManagement(restaurantId)` — the same genuine two-domain
 * span `ScheduleManagementView` already uses, needed here purely to resolve a
 * `TimeLog.staffId` to a display name for `TimeLogRow`. Owns only local UI
 * state: which correction dialog is open and which `TimeLog` it targets — no
 * `TimeLog`/`Staff` domain state lives here.
 *
 * This supersedes `StaffManagementView`'s interim home for the abandoned-shift
 * banner (see that view's doc comment) — it stays composed there too for now
 * since removing it is outside this task's scope, but this is the intended
 * long-term home per that comment.
 */
export function TimeLogsEditorView({ restaurantId }: TimeLogsEditorViewProps) {
  const { timeLogs, isLoading, unresolvedAbandonedTimeLogs, correctTimeLog } = useTimeTracking(restaurantId);
  const { staffList } = useStaffManagement(restaurantId);
  const correctionDialog = useDisclosure();
  const [editingTimeLogId, setEditingTimeLogId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const toast = useToast();

  const staffNameById = useMemo(() => {
    const map = new Map<string, string>();
    staffList.forEach((staff) => map.set(staff.id, staff.name));
    return map;
  }, [staffList]);

  const editingTimeLog = useMemo(
    () => (editingTimeLogId ? timeLogs.find((timeLog) => timeLog.id === editingTimeLogId) : undefined),
    [editingTimeLogId, timeLogs],
  );

  const handleOpenCorrect = useCallback(
    (timeLogId: string) => {
      setEditingTimeLogId(timeLogId);
      correctionDialog.open();
    },
    [correctionDialog],
  );

  const handleSubmit = useCallback(
    async (values: TimeLogCorrectionFormValues) => {
      if (!editingTimeLogId) return;
      setIsSubmitting(true);
      try {
        await correctTimeLog(editingTimeLogId, {
          ...(values.clockInAt ? { clockInAt: values.clockInAt } : {}),
          ...(values.clockOutAt ? { clockOutAt: values.clockOutAt } : {}),
          ...(values.breakStartAt ? { breakStartAt: values.breakStartAt } : {}),
          ...(values.breakEndAt ? { breakEndAt: values.breakEndAt } : {}),
          reason: values.reason,
        });
        correctionDialog.close();
      } catch {
        toast.show('Failed to save the time log correction', 'error');
      } finally {
        setIsSubmitting(false);
      }
    },
    [correctTimeLog, editingTimeLogId, correctionDialog, toast],
  );

  const columns: DataTableColumn<TimeLogResponseDto>[] = useMemo(
    () => [
      {
        key: 'id',
        label: 'Time log',
        render: (timeLog) => (
          <TimeLogRow
            timeLog={timeLog}
            staffName={staffNameById.get(timeLog.staffId) ?? 'Unknown staff'}
            onCorrect={handleOpenCorrect}
          />
        ),
      },
    ],
    [staffNameById, handleOpenCorrect],
  );

  return (
    <Root>
      <AbandonedShiftBanner count={unresolvedAbandonedTimeLogs.length} />

      <Header>
        <Typography variant="h6">Time Logs</Typography>
      </Header>

      {isLoading ? (
        <Loader label="Loading time logs…" />
      ) : (
        <DataTable
          columns={columns}
          rows={timeLogs}
          getRowKey={(timeLog) => timeLog.id}
          emptyMessage="No time logs yet."
        />
      )}

      <TimeLogCorrectionDialog
        open={correctionDialog.isOpen}
        initialValues={
          editingTimeLog
            ? {
                clockInAt: new Date(editingTimeLog.clockInAt).toISOString(),
                clockOutAt: editingTimeLog.clockOutAt ? new Date(editingTimeLog.clockOutAt).toISOString() : '',
                breakStartAt: editingTimeLog.breakStartAt ? new Date(editingTimeLog.breakStartAt).toISOString() : '',
                breakEndAt: editingTimeLog.breakEndAt ? new Date(editingTimeLog.breakEndAt).toISOString() : '',
              }
            : undefined
        }
        isSubmitting={isSubmitting}
        onSubmit={handleSubmit}
        onCancel={correctionDialog.close}
      />
    </Root>
  );
}
