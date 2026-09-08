import { useCallback } from 'react';
import { Typography } from '@mui/material';
import { StaffPickerTile, type StaffPickerTileStaff } from '../../components/StaffPickerTile';
import { useTimeTracking } from '../../hooks/useTimeTracking';
import { Grid, Root } from './StaffPickerView.styles';

/**
 * TDD §17a's mandatory disambiguation screen — rendered by `KioskPunchView`
 * whenever `useTimeTracking().staffMatches` has more than one entry (a PIN
 * that matched multiple staff members). One composed hook (`useTimeTracking`,
 * shared with `KioskPunchView` via the same `TimeLogProvider`), no local UI
 * state of its own.
 */
export function StaffPickerView() {
  const { staffMatches, selectStaff } = useTimeTracking();

  const handleSelect = useCallback(
    (staffId: string) => {
      const match = staffMatches.find((candidate) => candidate.id === staffId);
      if (match) selectStaff(match);
    },
    [staffMatches, selectStaff],
  );

  return (
    <Root>
      <Typography variant="h5">Multiple staff share that PIN — tap your name</Typography>
      <Grid>
        {staffMatches.map((staff: StaffPickerTileStaff) => (
          <StaffPickerTile key={staff.id} staff={staff} onSelect={handleSelect} />
        ))}
      </Grid>
    </Root>
  );
}
