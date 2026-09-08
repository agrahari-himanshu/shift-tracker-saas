import { memo } from 'react';
import { Avatar, Name, Root } from './StaffPickerTile.styles';

export interface StaffPickerTileStaff {
  id: string;
  name: string;
}

export interface StaffPickerTileProps {
  staff: StaffPickerTileStaff;
  onSelect: (staffId: string) => void;
}

/**
 * Pure — large-tap-target staff tile (frontend TDD §3.3), sized for tablet
 * kiosk use per FDD §7.2. Used by `StaffPickerView` to disambiguate a PIN
 * that matches more than one staff member (TDD §17a's mandatory
 * staff-picker requirement).
 */
export const StaffPickerTile = memo(function StaffPickerTile({ staff, onSelect }: StaffPickerTileProps) {
  return (
    <Root aria-label={staff.name} onClick={() => onSelect(staff.id)}>
      <Avatar>{staff.name.charAt(0).toUpperCase()}</Avatar>
      <Name variant="subtitle1">{staff.name}</Name>
    </Root>
  );
});
