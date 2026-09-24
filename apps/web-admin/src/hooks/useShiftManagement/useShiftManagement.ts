import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedValue, useToast } from '@shift-tracker/ui';
import type { CreateShiftRequestDto, GenerateAiScheduleRequestDto, UpdateShiftRequestDto } from '@shift-tracker/types';
import { useShiftContext } from '../../contexts/ShiftContext';
import { shiftService } from '../../services/shiftService';
import { schedulesAiService } from '../../services/schedulesAiService';
import { wsClient } from '../../services/apiClient';

interface ScheduleAiJobCompletedPayload {
  restaurantId: string;
  jobId: string;
  shiftCount: number;
}

interface ScheduleAiJobFailedPayload {
  restaurantId: string;
  jobId: string;
}

interface ShiftPublishedPayload {
  restaurantId: string;
}

/**
 * Composed hook (frontend TDD §4.2) — fetch-on-mount, manual shift CRUD, and
 * the AI-generate/review/publish flow, scoped to one `restaurantId`.
 *
 * There is no "get draft batch" endpoint (backend TDD §11): `activeJobId` is
 * the only handle on an in-flight/unpublished batch, set from
 * `schedulesAiService.generate`'s response and cleared on publish/discard.
 * Draft shifts are derived client-side by filtering `shifts` for
 * `draftBatchId === activeJobId && !publishedAt` — an accepted limitation is
 * that refreshing the page while a batch is still generating loses
 * `activeJobId` until `schedule.ai_job.completed` fires again (spec §3.2, §7).
 *
 * WS events are debounced ~250ms via `useDebouncedValue` (frontend TDD §7.4)
 * before triggering a refetch, so a burst of `shift.published` events
 * collapses into one refetch. This is the first hook in the codebase to wire
 * this pattern up — see `useStaffManagement.ts` for the sibling hook that
 * flagged the gap before `useDebouncedValue`/`useToast` existed.
 */
export function useShiftManagement(restaurantId: string) {
  const { shifts, setShifts, isLoading, setIsLoading } = useShiftContext();
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [wsEventCount, setWsEventCount] = useState(0);
  const debouncedWsEventCount = useDebouncedValue(wsEventCount, 250);
  const isFirstDebounceTick = useRef(true);
  const toast = useToast();

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await shiftService.listShifts(restaurantId);
      setShifts(result);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId, setIsLoading, setShifts]);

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

  // Join this restaurant's real-time room so the broadcasts subscribed to below actually reach
  // this socket — the gateway never delivers a `restaurant:<id>` room broadcast to a user-token
  // socket that hasn't explicitly joined that room (`RealtimeGateway.onJoinRestaurant`). Leaves
  // the room on unmount/restaurantId-change; reconnect-after-network-blip re-joins are handled
  // inside `WsClient` itself, not here.
  useEffect(() => {
    wsClient.joinRestaurant(restaurantId).catch((err) => {
      console.warn(`Failed to join restaurant room "${restaurantId}" for shift updates.`, err);
    });
    return () => {
      wsClient.leaveRestaurant(restaurantId);
    };
  }, [restaurantId]);

  useEffect(() => {
    const handlePublished = (payload: ShiftPublishedPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setWsEventCount((count) => count + 1);
    };
    const handleJobCompleted = (payload: ScheduleAiJobCompletedPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setActiveJobId(payload.jobId);
      setWsEventCount((count) => count + 1);
      toast.show(`AI schedule draft ready — ${payload.shiftCount} shift(s) to review.`, 'info');
    };
    // `schedule.ai_job.failed` (backend RealtimeGateway) — the AI job permanently failed.
    // Clear whatever "generating…" state is currently held (`isGenerating`/`activeJobId`) so the
    // "Generate with AI" action becomes available again, and surface the failure via the same
    // `useToast` mechanism `useTimeTracking.ts`'s `handleWeeklyCapAlert` uses, but with the
    // `'error'` variant since — unlike a weekly-cap breach — this is not a non-blocking
    // visibility signal, it's an action that did not complete.
    const handleJobFailed = (payload: ScheduleAiJobFailedPayload) => {
      if (payload.restaurantId !== restaurantId) return;
      setIsGenerating(false);
      setActiveJobId(null);
      toast.show('AI schedule generation failed. Please try again.', 'error');
    };

    wsClient.on<ShiftPublishedPayload>('shift.published', handlePublished);
    wsClient.on<ScheduleAiJobCompletedPayload>('schedule.ai_job.completed', handleJobCompleted);
    wsClient.on<ScheduleAiJobFailedPayload>('schedule.ai_job.failed', handleJobFailed);

    return () => {
      wsClient.off('shift.published', handlePublished);
      wsClient.off('schedule.ai_job.completed', handleJobCompleted);
      wsClient.off('schedule.ai_job.failed', handleJobFailed);
    };
  }, [restaurantId, toast]);

  const createShift = useCallback(
    async (body: CreateShiftRequestDto) => {
      await shiftService.createShift(restaurantId, body);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const updateShift = useCallback(
    async (shiftId: string, body: UpdateShiftRequestDto) => {
      await shiftService.updateShift(restaurantId, shiftId, body);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const deleteShift = useCallback(
    async (shiftId: string) => {
      await shiftService.deleteShift(restaurantId, shiftId);
      await refetch();
    },
    [restaurantId, refetch],
  );

  const generateAiDraft = useCallback(
    async (body: GenerateAiScheduleRequestDto) => {
      setIsGenerating(true);
      try {
        const { jobId } = await schedulesAiService.generate(restaurantId, body);
        setActiveJobId(jobId);
      } finally {
        setIsGenerating(false);
      }
    },
    [restaurantId],
  );

  const draftShifts = useMemo(
    () => (activeJobId ? shifts.filter((shift) => shift.draftBatchId === activeJobId && !shift.publishedAt) : []),
    [shifts, activeJobId],
  );

  const publishAiDraft = useCallback(async () => {
    if (!activeJobId) return;
    await schedulesAiService.publish(restaurantId, activeJobId);
    setActiveJobId(null);
    await refetch();
  }, [restaurantId, activeJobId, refetch]);

  const discardAiDraft = useCallback(async () => {
    if (!activeJobId) return;
    await Promise.all(draftShifts.map((shift) => shiftService.deleteShift(restaurantId, shift.id)));
    setActiveJobId(null);
    await refetch();
  }, [restaurantId, activeJobId, draftShifts, refetch]);

  const publishedShifts = useMemo(() => shifts.filter((shift) => Boolean(shift.publishedAt)), [shifts]);

  return {
    shifts: publishedShifts,
    draftShifts,
    isLoading,
    isGenerating,
    activeJobId,
    createShift,
    updateShift,
    deleteShift,
    generateAiDraft,
    publishAiDraft,
    discardAiDraft,
    refetch,
  };
}
