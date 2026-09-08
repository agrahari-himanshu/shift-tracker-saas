import { styled } from '@mui/material/styles';
import MuiChip from '@mui/material/Chip';
import MuiBox from '@mui/material/Box';
import { marineColors } from '../../theme/palette';

export const DotIcon = styled(MuiBox)(({ theme }) => ({
  width: theme.spacing(0.75),
  height: theme.spacing(0.75),
  borderRadius: '50%',
  backgroundColor: 'currentColor',
  flexShrink: 0,
})) as typeof MuiBox;

// The dot icon must render in the same color as the chip's text (DS requirement),
// so the icon slot inherits the root color rather than MUI's default gray.
const inheritIconColor = {
  '& .MuiChip-icon': {
    color: 'inherit',
  },
} as const;

// Status variant styled components
export const StyledChipStatusNew = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusNew.bg,
  color: marineColors.chip.statusNew.text,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipStatusStarted = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusStarted.bg,
  color: marineColors.chip.statusStarted.text,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipStatusHold = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusHold.bg,
  color: marineColors.chip.statusHold.text,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipStatusReady = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusReady.bg,
  color: marineColors.chip.statusReady.text,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipStatusComplete = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.lightGray,
  color: marineColors.darkGray,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipStatusCancelled = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusCancelled.bg,
  color: marineColors.chip.statusCancelled.text,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

// Pill variant styled components
export const StyledChipPillBooked = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillBooked,
  color: marineColors.white,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipPillQueued = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillQueued,
  color: marineColors.white,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipPillOnWater = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillOnWater,
  color: marineColors.white,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

export const StyledChipPillComplete = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillComplete,
  color: marineColors.white,
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
  ...inheritIconColor,
})) as typeof MuiChip;

// Financial variant styled components
export const StyledChipFinancialPaid = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialPaid.bg,
  color: marineColors.chip.financialPaid.text,
  fontSize: theme.typography.body1.fontSize,
  fontWeight: 500,
  borderRadius: theme.spacing(0.5),
})) as typeof MuiChip;

export const StyledChipFinancialDue = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialDue.bg,
  color: marineColors.error,
  fontSize: theme.typography.body1.fontSize,
  fontWeight: 500,
  borderRadius: theme.spacing(0.5),
})) as typeof MuiChip;

export const StyledChipFinancialUpcoming = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialUpcoming.bg,
  color: marineColors.primary,
  fontSize: theme.typography.body1.fontSize,
  fontWeight: 500,
  borderRadius: theme.spacing(0.5),
})) as typeof MuiChip;

export const StyledChipFinancialCredit = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialCredit.bg,
  color: marineColors.primary,
  fontSize: theme.typography.body1.fontSize,
  fontWeight: 500,
  borderRadius: theme.spacing(0.5),
})) as typeof MuiChip;

// Styled component lookup maps for runtime selection
export const STATUS_STYLED_MAP = {
  new: StyledChipStatusNew,
  started: StyledChipStatusStarted,
  hold: StyledChipStatusHold,
  ready: StyledChipStatusReady,
  complete: StyledChipStatusComplete,
  cancelled: StyledChipStatusCancelled,
} as const;

export const PILL_STYLED_MAP = {
  booked: StyledChipPillBooked,
  queued: StyledChipPillQueued,
  'on-water': StyledChipPillOnWater,
  complete: StyledChipPillComplete,
} as const;

export const FINANCIAL_STYLED_MAP = {
  paid: StyledChipFinancialPaid,
  due: StyledChipFinancialDue,
  upcoming: StyledChipFinancialUpcoming,
  credit: StyledChipFinancialCredit,
} as const;
