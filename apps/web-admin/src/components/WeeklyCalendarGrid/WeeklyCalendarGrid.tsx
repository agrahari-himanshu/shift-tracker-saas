import { Fragment, memo } from 'react';
import { Typography } from '@mui/material';
import { EmptyState } from '@shift-tracker/ui';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftBlock } from '../ShiftBlock';
import { Grid, HeaderCell, SlotCell, StaffCell } from './WeeklyCalendarGrid.styles';
import { getDaysOfWeek, isOnDate } from './dateUtils';

export interface WeeklyCalendarGridProps {
  weekStartDate: string;
  staffList: { id: string; name: string }[];
  shifts: ShiftResponseDto[];
  onSlotClick: (staffId: string, date: string) => void;
  onShiftClick: (shiftId: string) => void;
}

/**
 * Pure component (frontend TDD §3.2) — staff-rows × day-columns grid. Takes
 * already-fetched `shifts` and lays them out; knows nothing about fetching,
 * drafts, or publish state — the View filters/derives before passing rows in.
 */
export const WeeklyCalendarGrid = memo(function WeeklyCalendarGrid({
  weekStartDate,
  staffList,
  shifts,
  onSlotClick,
  onShiftClick,
}: WeeklyCalendarGridProps) {
  if (staffList.length === 0) {
    return <EmptyState title="No staff to schedule yet." description="Add staff before building a schedule." />;
  }

  const days = getDaysOfWeek(weekStartDate);

  return (
    <Grid>
      <HeaderCell />
      {days.map((day) => (
        <HeaderCell key={day}>
          <Typography variant="caption">{day}</Typography>
        </HeaderCell>
      ))}
      {staffList.map((staff) => (
        <Fragment key={staff.id}>
          <StaffCell>
            <Typography variant="body2">{staff.name}</Typography>
          </StaffCell>
          {days.map((day) => {
            const shiftsForSlot = shifts.filter(
              // `startTime` is typed `Date` but arrives as an ISO string over
              // the wire (see `ShiftBlock`'s comment for the precedent).
              (shift) => shift.staffId === staff.id && isOnDate(String(shift.startTime), day),
            );
            return (
              <SlotCell key={`${staff.id}-${day}`} onClick={() => shiftsForSlot.length === 0 && onSlotClick(staff.id, day)}>
                {shiftsForSlot.map((shift) => (
                  <ShiftBlock key={shift.id} shift={shift} staffName={staff.name} onClick={() => onShiftClick(shift.id)} />
                ))}
              </SlotCell>
            );
          })}
        </Fragment>
      ))}
    </Grid>
  );
});
