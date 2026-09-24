import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedValue, useToast } from '@shift-tracker/ui';
import type { CorrectTimeLogRequestDto } from '@shift-tracker/types';
import { useTimeLogContext } from '../../contexts/TimeLogContext';
import { timeLogService } from '../../services/timeLogService';
import { wsClient } from '../../services/apiClient';

interface TimeLogUpdatedPayload {
  restaurantId: string;
  staffId: string;
  timeLogId: string;
}

// Thin-ID-only payloads (backend TDD §10) — `staffId`/`timeLogId` are never
// rendered directly, only used to decide "does this event apply to the
// restaurant room I'm in," per this project's re-fetch-via-REST contract.
type TimeLogAbandonedAlertPayload = TimeLogUpdatedPayload;
type TimeLogWeeklyCapAlertPayload = TimeLogUpdatedPayload;

/**
 * Composed hook (frontend TDD §4.2) — owns fetch-on-mount, manual correction,
 * and the WS-triggered refetch for `TimeLog`, scoped to one `restaurantId`.
 * The "one composed hook shared verbatim between `web-admin` and `web-kiosk`"
 * shape frontend TDD §4.2 describes for `useTimeTracking` covers the kiosk
 * clock-in/out/break punch flow, which is not yet built anywhere in this repo
 * (Phase 5 frontend TODO — `TimeLogsEditorView`/`TimeLogRow` are also still
 * unbuilt); this hook currently covers only the `web-admin` side (list +
 * manual correction + the three `TimeLog` realtime alerts below).
 *
 * `TimeLogContext` subscribes to three WS events (frontend TDD §4.2's table):
 * `timelog.updated`, `timelog.abandoned_alert`, `timelog.weekly_cap_alert`.
 * All three are debounced ~250ms via `useDebouncedValue` (§7.4) into a single
 * refetch, mirroring `useShiftManagement`'s pattern for `shift.published`/
 * `schedule.ai_job.completed`. Beyond the shared refetch, the two alert
 * events get their own UI treatment for the reason TDD §10's revision note
 * gives: an abandoned shift is an unresolved operational problem (the
 * persistent banner data — `unresolvedAbandonedTimeLogs` below — comes
 * straight from the refetched `TimeLog` rows themselves, via
 * `abandonedAlertSentAt != null && clockOutAt == null`, so it needs no
 * separate dismiss action; a manual correction that supplies `clockOutAt`
 * makes the row drop out of this filter the next time this same refetch
 * runs), while a weekly-cap breach is a real, already-paid, non-blocking
 * visibility signal — surfaced once via an auto-dismissing `useToast` call
 * (`variant: 'info'`), not accumulated into any persistent state.
 */
export function useTimeTracking(restaurantId: string) {
  const { timeLogs, setTimeLogs, isLoading, setIsLoading } = useTimeLogContext();
  const [wsEventCount, setWsEventCount] = useState(0);
  const debouncedWsEventCount = useDebouncedValue(wsEventCount, 250);
  const isFirstDebounceTick = useRef(true);
  const toast = useToast();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await timeLogService.listTimeLogs(restaurantId);
      setTimeLogs(result);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId, setIsLoading, setTimeLogs]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (isFirstDebounceTick.current) {
      isFirstDebounceTick.current = false;
      return;
    }
    refetch();
  }, [debouncedWsEventCount, refetch]);

  // Join this restaurant's real-time room so the `timelog.*` broadcasts subscribed to below
  // actually reach this socket — see `useShiftManagement`'s identical join/leave effect for the
  // full rationale (`RealtimeGateway.onJoinRestaurant` gates room membership; reconnect re-join
  // is handled inside `WsClient`, not here).
  useEffect(() => {
    wsClient.joinRestaurant(restaurantId).catch((err) => {
      console.warn(`Failed to join restaurant room "${restaurantId}" for time-log updates.`, err);
    });
    return () => {
      wsClient.leaveRestaurant(restaurantId);
    };
  }, [restaurantId]);

  useEffect(() => {
    const handleUpdated = (payload: TimeLogUpdatedPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setWsEventCount((count) => count + 1);
    };
    const handleAbandonedAlert = (payload: TimeLogAbandonedAlertPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setWsEventCount((count) => count + 1);
    };
    const handleWeeklyCapAlert = (payload: TimeLogWeeklyCapAlertPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setWsEventCount((count) => count + 1);
      toast.show('A staff member has exceeded their weekly hour cap. Hours worked are still paid in full.', 'info');
    };

    wsClient.on<TimeLogUpdatedPayload>('timelog.updated', handleUpdated);
    wsClient.on<TimeLogAbandonedAlertPayload>('timelog.abandoned_alert', handleAbandonedAlert);
    wsClient.on<TimeLogWeeklyCapAlertPayload>('timelog.weekly_cap_alert', handleWeeklyCapAlert);

    return () => {
      wsClient.off('timelog.updated', handleUpdated);
      wsClient.off('timelog.abandoned_alert', handleAbandonedAlert);
      wsClient.off('timelog.weekly_cap_alert', handleWeeklyCapAlert);
    };
  }, [restaurantId, toast]);

  const correctTimeLog = useCallback(
    async (timeLogId: string, body: CorrectTimeLogRequestDto) => {
      await timeLogService.correctTimeLog(timeLogId, body);
      await refetch();
    },
    [refetch],
  );

  const unresolvedAbandonedTimeLogs = useMemo(
    () => timeLogs.filter((timeLog) => timeLog.abandonedAlertSentAt !== null && timeLog.clockOutAt === null),
    [timeLogs],
  );

  return {
    timeLogs,
    isLoading,
    unresolvedAbandonedTimeLogs,
    correctTimeLog,
    refetch,
  };
}
