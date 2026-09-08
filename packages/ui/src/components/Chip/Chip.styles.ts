import { styled } from '@mui/material/styles';
import MuiChip from '@mui/material/Chip';
import MuiBox from '@mui/material/Box';

export const StyledChip = styled(MuiChip)({});

export const DotIcon = styled(MuiBox)({
  width: '6px',
  height: '6px',
  borderRadius: '50%',
  backgroundColor: 'currentColor',
  flexShrink: 0,
});

// Color maps for each variant
export const STATUS_COLORS = {
  new: { bg: '#FEFCE8', text: '#854D0E' },
  started: { bg: '#EFF6FF', text: '#1D4ED8' },
  hold: { bg: '#FFF7ED', text: '#C2410C' },
  ready: { bg: '#ECFDF5', text: '#065F46' },
  complete: { bg: '#F9F9F9', text: '#687277' },
  cancelled: { bg: '#FEF2F2', text: '#991B1B' },
} as const;

export const PILL_COLORS = {
  booked: 'rgba(96,7,102,0.7)',
  queued: 'rgba(163,43,0,0.7)',
  'on-water': 'rgba(0,17,201,0.7)',
  complete: '#0DB38C',
} as const;

export const FINANCIAL_COLORS = {
  paid: { bg: 'rgba(13,179,140,0.10)', text: '#0DB38C' },
  due: { bg: 'rgba(255,96,96,0.10)', text: '#FF6060' },
  upcoming: { bg: 'rgba(30,98,134,0.10)', text: '#1E6286' },
  credit: { bg: 'rgba(30,98,134,0.10)', text: '#1E6286' },
} as const;
