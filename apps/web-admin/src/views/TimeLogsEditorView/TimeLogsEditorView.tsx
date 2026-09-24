import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import {
  DataTable,
  DataTableColumn,
  DataTableFilterDef,
  Loader,
  useDisclosure,
  useTableFilters,
  useToast,
} from '@shift-tracker/ui';
import { ApiError } from '@shift-tracker/api-client';
import type { TimeLogResponseDto } from '@shift-tracker/types';
import { useTimeTracking } from '../../hooks/useTimeTracking';
import { useStaffManagement } from '../../hooks/useStaffManagement';
import { usePayrollPeriod } from '../../hooks/usePayrollPeriod';
import { useAuth } from '../../hooks/useAuth';
import { TimeLogRow } from '../../components/TimeLogRow';
import { TimeLogCorrectionDialog } from '../../components/TimeLogCorrectionDialog';
import type { TimeLogCorrectionFormValues } from '../../components/TimeLogCorrectionDialog';
import { AbandonedShiftBanner } from '../../components/AbandonedShiftBanner';
import { PayrollPeriodStatus } from '../../components/PayrollPeriodStatus';
import { Header, Root } from './TimeLogsEditorView.styles';

export interface TimeLogsEditorViewProps {
  restaurantId: string;
}

// Static config passed through to `DataTable`'s virtualization opt-in
// (frontend TDD §7.2) — the row-height guess is only the initial estimate
// used before `TimeLogRow`'s real (measured) height settles, since it
// includes variable-height tooltip-trigger content; `containerHeight` is a
// `theme.spacing()`-unit count for the bounded scroll viewport.
const TIME_LOG_ROW_ESTIMATE_HEIGHT = 88;
const TIME_LOG_TABLE_CONTAINER_HEIGHT_UNITS = 70;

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
 *
 * Also composes `usePayrollPeriod(restaurantId)` (payroll-period locking, C3) and
 * reads `useAuth().memberships` for the OWNER-only lock/reopen gate, the same
 * "check role via `useAuth()` in the View" pattern `AdminShellView`/`DashboardView`
 * already use (there is no restaurant-scoped role in `AuthMembershipDto` yet, so
 * this is company-role-only, same defense-in-depth gap `TimeLogsEditorPage`'s route
 * guard already documents — the server is the real enforcement point).
 */
export function TimeLogsEditorView({ restaurantId }: TimeLogsEditorViewProps) {
  const { timeLogs, isLoading, unresolvedAbandonedTimeLogs, correctTimeLog } = useTimeTracking(restaurantId);
  const { staffList } = useStaffManagement(restaurantId);
  const { period, lock, reopen } = usePayrollPeriod(restaurantId);
  const { memberships } = useAuth();
  const isOwner = memberships.some((membership) => membership.role === 'OWNER');
  const correctionDialog = useDisclosure();
  const [editingTimeLogId, setEditingTimeLogId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPeriodActionPending, setIsPeriodActionPending] = useState(false);
  const toast = useToast();

  const staffNameById = useMemo(() => {
    const map = new Map<string, string>();
    staffList.forEach((staff) => map.set(staff.id, staff.name));
    return map;
  }, [staffList]);

  // Searchable text (staff name) isn't on `TimeLogResponseDto` itself, only
  // derived via `staffNameById` — so this filter def is rebuilt in a
  // `useMemo` keyed on that map, rather than a module const, and its
  // predicate closes over it (frontend TDD §7.2 revision note, 2026-09-24).
  const timeLogSearchFilters: DataTableFilterDef<TimeLogResponseDto>[] = useMemo(
    () => [
      {
        key: 'q',
        kind: 'search',
        label: 'Search time logs',
        placeholder: 'Search by staff name…',
        matches: (timeLog, value) =>
          (staffNameById.get(timeLog.staffId) ?? '').toLowerCase().includes(value.toLowerCase()),
      },
    ],
    [staffNameById],
  );

  const { filterValues, setFilterValue, resetFilters, filteredRows, activeFilterCount } = useTableFilters(
    timeLogs,
    timeLogSearchFilters,
  );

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
        // DEVIATION (multiple-breaks-per-shift task, 2026-09-24): breakStartAt/breakEndAt
        // removed — CorrectTimeLogRequestDto is now clockInAt/clockOutAt-only, see that DTO's
        // doc comment. TODO(frontend-engineer): reintroduce break correction once a multi-break
        // correction API shape is decided.
        await correctTimeLog(editingTimeLogId, {
          ...(values.clockInAt ? { clockInAt: values.clockInAt } : {}),
          ...(values.clockOutAt ? { clockOutAt: values.clockOutAt } : {}),
          reason: values.reason,
        });
        correctionDialog.close();
      } catch (err) {
        // A 409 here is the backend's documented signal (payroll-period locking,
        // C3) that the log's payroll period is locked — surface that distinctly
        // rather than the generic message, since it's actionable (reopen the
        // period, or that's expected and the manager should stop trying).
        if (err instanceof ApiError && err.status === 409) {
          toast.show('This payroll period is locked. Reopen it before correcting this time log.', 'error');
        } else {
          toast.show('Failed to save the time log correction', 'error');
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [correctTimeLog, editingTimeLogId, correctionDialog, toast],
  );

  const handleLockPeriod = useCallback(async () => {
    setIsPeriodActionPending(true);
    try {
      await lock();
    } catch {
      toast.show('Failed to lock the payroll period', 'error');
    } finally {
      setIsPeriodActionPending(false);
    }
  }, [lock, toast]);

  const handleReopenPeriod = useCallback(async () => {
    setIsPeriodActionPending(true);
    try {
      await reopen();
    } catch {
      toast.show('Failed to reopen the payroll period', 'error');
    } finally {
      setIsPeriodActionPending(false);
    }
  }, [reopen, toast]);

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
        <PayrollPeriodStatus
          period={period}
          canManage={isOwner}
          isSubmitting={isPeriodActionPending}
          onLock={handleLockPeriod}
          onReopen={handleReopenPeriod}
        />
      </Header>

      {isLoading ? (
        <Loader label="Loading time logs…" />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredRows}
          getRowKey={(timeLog) => timeLog.id}
          emptyMessage="No time logs yet."
          virtualize
          estimateRowHeight={TIME_LOG_ROW_ESTIMATE_HEIGHT}
          containerHeight={TIME_LOG_TABLE_CONTAINER_HEIGHT_UNITS}
          filters={timeLogSearchFilters}
          filterValues={filterValues}
          onFilterChange={setFilterValue}
          onFiltersReset={activeFilterCount > 0 ? resetFilters : undefined}
        />
      )}

      <TimeLogCorrectionDialog
        open={correctionDialog.isOpen}
        initialValues={
          editingTimeLog
            ? {
                clockInAt: new Date(editingTimeLog.clockInAt).toISOString(),
                clockOutAt: editingTimeLog.clockOutAt ? new Date(editingTimeLog.clockOutAt).toISOString() : '',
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
