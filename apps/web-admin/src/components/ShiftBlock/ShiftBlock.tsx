import { memo } from 'react';
import { Typography } from '@mui/material';
import type { ShiftResponseDto } from '@shift-tracker/types';
import { ShiftSourceBadge } from '../ShiftSourceBadge';
import { Root } from './ShiftBlock.styles';

export interface ShiftBlockProps {
  shift: ShiftResponseDto;
  staffName: string;
  onClick?: () => void;
}

function formatTimeRange(startTime: string, endTime: string): string {
  const format = (iso: string) => new Date(iso).toISOString().slice(11, 16);
  return `${format(startTime)} – ${format(endTime)}`;
}

/**
 * Pure component (frontend TDD §3.2) — renders one shift. Color/badge driven
 * by `shift.source`, not internal logic; knows nothing about how it was
 * fetched or whether it's a draft.
 */
export const ShiftBlock = memo(function ShiftBlock({ shift, staffName, onClick }: ShiftBlockProps) {
  // `ShiftResponseDto.startTime`/`endTime` are typed `Date` (class-transformer's
  // DTO shape) but arrive over the wire as ISO strings (JSON has no Date type)
  // — same wire/type gap `EnrollmentCodeResponseDto.expiresAt` already has
  // elsewhere in this codebase (see `DeviceManagementView`'s comment).
  return (
    <Root $source={shift.source} onClick={onClick}>
      <Typography variant="body2">{staffName}</Typography>
      <Typography variant="caption">{formatTimeRange(String(shift.startTime), String(shift.endTime))}</Typography>
      <ShiftSourceBadge source={shift.source} />
    </Root>
  );
});
