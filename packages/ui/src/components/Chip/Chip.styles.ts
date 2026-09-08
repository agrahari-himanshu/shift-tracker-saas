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
}));

// Status variant styled components
export const StyledChipStatusNew = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusNew.bg,
  color: marineColors.chip.statusNew.text,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipStatusStarted = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusStarted.bg,
  color: marineColors.chip.statusStarted.text,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipStatusHold = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusHold.bg,
  color: marineColors.chip.statusHold.text,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipStatusReady = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusReady.bg,
  color: marineColors.chip.statusReady.text,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipStatusComplete = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.lightGray,
  color: marineColors.darkGray,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipStatusCancelled = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.statusCancelled.bg,
  color: marineColors.chip.statusCancelled.text,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

// Pill variant styled components
export const StyledChipPillBooked = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillBooked,
  color: marineColors.white,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipPillQueued = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillQueued,
  color: marineColors.white,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipPillOnWater = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillOnWater,
  color: marineColors.white,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

export const StyledChipPillComplete = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.pillComplete,
  color: marineColors.white,
  fontWeight: 600,
  borderRadius: theme.spacing(12.5),
}));

// Financial variant styled components
export const StyledChipFinancialPaid = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialPaid.bg,
  color: marineColors.chip.financialPaid.text,
  fontWeight: 600,
  borderRadius: theme.spacing(0.5),
}));

export const StyledChipFinancialDue = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialDue.bg,
  color: marineColors.error,
  fontWeight: 600,
  borderRadius: theme.spacing(0.5),
}));

export const StyledChipFinancialUpcoming = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialUpcoming.bg,
  color: marineColors.primary,
  fontWeight: 600,
  borderRadius: theme.spacing(0.5),
}));

export const StyledChipFinancialCredit = styled(MuiChip)(({ theme }) => ({
  backgroundColor: marineColors.chip.financialCredit.bg,
  color: marineColors.primary,
  fontWeight: 600,
  borderRadius: theme.spacing(0.5),
}));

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
