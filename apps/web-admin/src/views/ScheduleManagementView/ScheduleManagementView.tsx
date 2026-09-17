import { useCallback, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { Button, Loader, useDisclosure, useToast } from '@shift-tracker/ui';
import { useShiftManagement } from '../../hooks/useShiftManagement';
import { useStaffManagement } from '../../hooks/useStaffManagement';
import { WeeklyCalendarGrid } from '../../components/WeeklyCalendarGrid';
import { ShiftFormDialog } from '../../components/ShiftFormDialog';
import type { ShiftFormValues } from '../../components/ShiftFormDialog';
import { AiGenerateDialog } from '../../components/AiGenerateDialog';
import type { AiGenerateFormValues } from '../../components/AiGenerateDialog';
import { AiDraftReviewBanner } from '../../components/AiDraftReviewBanner';
import { getMondayOfWeek, addDays, toIsoInstant } from './weekUtils';
import { Header, HeaderActions, Root } from './ScheduleManagementView.styles';

export interface ScheduleManagementViewProps {
  restaurantId: string;
}

/**
 * Composes `useShiftManagement(restaurantId)` and `useStaffManagement(restaurantId)`
 * — the two-domain exception frontend TDD §5 explicitly calls out for a
 * schedule view. Owns local UI state: selected week, which dialog is open,
 * which shift is being edited.
 *
 * Scope trim: `useShiftManagement`'s `updateShift` and `deleteShift` are not
 * yet wired to an edit/delete-existing-shift flow — clicking an existing
 * `ShiftBlock` currently does nothing (`onShiftClick={() => {}}`), so neither
 * is destructured here (would otherwise trip `noUnusedLocals`). A manually
 * created shift can currently only be removed by discarding its entire AI
 * draft batch or going around this UI — there is no per-shift delete path.
 * The slot-click (create) path is fully wired end-to-end; wiring
 * `onShiftClick` to open `ShiftFormDialog` in edit mode + call
 * `updateShift`/`deleteShift` is a small, mechanical follow-up using the
 * same dialog.
 */
export function ScheduleManagementView({ restaurantId }: ScheduleManagementViewProps) {
  const {
    shifts,
    draftShifts,
    isLoading,
    isGenerating,
    activeJobId,
    createShift,
    generateAiDraft,
    publishAiDraft,
    discardAiDraft,
  } = useShiftManagement(restaurantId);
  const { staffList } = useStaffManagement(restaurantId);
  const toast = useToast();

  const [weekStartDate, setWeekStartDate] = useState(() => getMondayOfWeek(new Date()));
  const shiftDialog = useDisclosure();
  const aiDialog = useDisclosure();
  const [editingSlot, setEditingSlot] = useState<{ staffId: string; date: string } | null>(null);
  const [isSubmittingShift, setIsSubmittingShift] = useState(false);
  const [isSubmittingAiGenerate, setIsSubmittingAiGenerate] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const visibleShifts = useMemo(() => [...shifts, ...draftShifts], [shifts, draftShifts]);

  const handleSlotClick = useCallback(
    (staffId: string, date: string) => {
      setEditingSlot({ staffId, date });
      shiftDialog.open();
    },
    [shiftDialog],
  );

  const handleShiftFormSubmit = useCallback(
    async (values: ShiftFormValues) => {
      setIsSubmittingShift(true);
      try {
        await createShift({
          staffId: values.staffId,
          startTime: toIsoInstant(values.date, values.startTime),
          endTime: toIsoInstant(values.date, values.endTime),
        });
        shiftDialog.close();
      } catch {
        toast.show('Failed to create shift', 'error');
      } finally {
        setIsSubmittingShift(false);
      }
    },
    [createShift, shiftDialog, toast],
  );

  const handleAiGenerateSubmit = useCallback(
    async (values: AiGenerateFormValues) => {
      setIsSubmittingAiGenerate(true);
      try {
        await generateAiDraft(values);
        aiDialog.close();
      } catch {
        toast.show('Failed to start AI schedule generation', 'error');
      } finally {
        setIsSubmittingAiGenerate(false);
      }
    },
    [generateAiDraft, aiDialog, toast],
  );

  const handlePublish = useCallback(async () => {
    setIsPublishing(true);
    try {
      await publishAiDraft();
    } catch {
      toast.show('Failed to publish schedule', 'error');
    } finally {
      setIsPublishing(false);
    }
  }, [publishAiDraft, toast]);

  return (
    <Root>
      <Header>
        <Typography variant="h6">Schedule — week of {weekStartDate}</Typography>
        <HeaderActions>
          <Button variant="text" onClick={() => setWeekStartDate((current) => addDays(current, -7))}>
            Previous week
          </Button>
          <Button variant="text" onClick={() => setWeekStartDate((current) => addDays(current, 7))}>
            Next week
          </Button>
          <Button variant="outlined" onClick={aiDialog.open} disabled={Boolean(activeJobId)}>
            Generate with AI
          </Button>
        </HeaderActions>
      </Header>

      {isLoading ? (
        <Loader label="Loading schedule…" />
      ) : (
        <>
          <AiDraftReviewBanner
            draftShiftCount={draftShifts.length}
            isPublishing={isPublishing}
            onPublish={handlePublish}
            onDiscard={discardAiDraft}
          />

          <WeeklyCalendarGrid
            weekStartDate={weekStartDate}
            staffList={staffList.map((staff) => ({ id: staff.id, name: staff.name }))}
            shifts={visibleShifts}
            onSlotClick={handleSlotClick}
            onShiftClick={() => {}}
          />
        </>
      )}

      <ShiftFormDialog
        open={shiftDialog.isOpen}
        staffList={staffList.map((staff) => ({ id: staff.id, name: staff.name, weeklyHourCap: staff.weeklyHourCap }))}
        initialValues={editingSlot ? { staffId: editingSlot.staffId, date: editingSlot.date } : undefined}
        isSubmitting={isSubmittingShift}
        onSubmit={handleShiftFormSubmit}
        onCancel={shiftDialog.close}
      />

      <AiGenerateDialog
        open={aiDialog.isOpen}
        staffList={staffList.map((staff) => ({ id: staff.id, name: staff.name }))}
        isSubmitting={isSubmittingAiGenerate || isGenerating}
        onSubmit={handleAiGenerateSubmit}
        onCancel={aiDialog.close}
      />
    </Root>
  );
}
