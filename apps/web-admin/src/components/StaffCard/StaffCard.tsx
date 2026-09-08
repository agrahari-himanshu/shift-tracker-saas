import { memo } from 'react';
import { Typography } from '@mui/material';
import { Button } from '@shift-tracker/ui';
import type { StaffResponseDto } from '@shift-tracker/types';
import { ActionButtons, HourCapBox, NameBox, Root } from './StaffCard.styles';

export interface StaffCardProps {
  staff: StaffResponseDto;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Pure component (frontend TDD §3) — no context, no fetching. `onEdit`/`onDelete`
 * are callback props; this card never calls `staffService` directly.
 */
export const StaffCard = memo(function StaffCard({ staff, onEdit, onDelete }: StaffCardProps) {
  return (
    <Root>
      <NameBox>
        <Typography variant="body1">{staff.name}</Typography>
        <HourCapBox>
          {staff.weeklyHourCap != null ? `${staff.weeklyHourCap} hrs/week cap` : 'No hour cap'}
        </HourCapBox>
      </NameBox>
      <ActionButtons>
        <Button variant="text" onClick={() => onEdit(staff.id)}>
          Edit
        </Button>
        <Button variant="text" color="error" onClick={() => onDelete(staff.id)}>
          Delete
        </Button>
      </ActionButtons>
    </Root>
  );
});
