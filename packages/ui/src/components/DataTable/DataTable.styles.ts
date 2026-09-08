import { styled } from '@mui/material/styles';
import { Box, TableContainer, TableCell, TableRow, TableSortLabel } from '@mui/material';

// Marine Design System — `.tt-table-wrap` (marine-design-system.md
// §Organisms → DataTable): bordered, rounded (16px) white shell around the
// table; `border-collapse: separate` is required for the border-radius to
// clip correctly, so it's set here rather than left to MUI's default table
// layout.
export const TableWrap = styled(TableContainer)(({ theme }) => ({
  borderRadius: 16,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  overflow: 'hidden',
  '& table': {
    borderCollapse: 'separate',
    borderSpacing: 0,
  },
})) as any;

// `.tt-table-wrap thead th`: light-gray header band, 14px/600 dark-gray
// label, first column gets extra left padding.
export const HeaderCell = styled(TableCell)(({ theme }) => ({
  padding: theme.spacing(1.5),
  fontSize: theme.typography.body1.fontSize,
  fontWeight: theme.typography.fontWeightBold,
  color: theme.palette.text.secondary,
  backgroundColor: theme.palette.background.default,
  borderBottom: `1px solid ${theme.palette.divider}`,
  '&:first-of-type': {
    paddingLeft: theme.spacing(3),
  },
})) as any;

// Header row never gets the hover treatment — kept as its own styled
// component (rather than a conditional override of `BodyRow`) per the
// styling convention that anything conditional/reused moves into
// `.styles.ts` as its own `styled()` component.
export const HeaderRow = styled(TableRow)(() => ({})) as any;

// `.tt-table-wrap tbody tr:hover` — row hover + `td` divider/padding/color
// rules. Row dividers sit on the `<td>` (`border-top`), matching the DS's
// explicit rule that dividers must not go on `<tr>` under
// `border-collapse: separate`.
export const BodyRow = styled(TableRow)(({ theme }) => ({
  cursor: 'default',
  transition: 'background-color 0.1s',
  '&:hover': {
    backgroundColor: theme.palette.background.default,
  },
})) as any;

export const BodyCell = styled(TableCell)(({ theme }) => ({
  padding: theme.spacing(2, 1.5),
  fontSize: theme.typography.body1.fontSize,
  color: theme.palette.text.secondary,
  borderTop: `1px solid ${theme.palette.divider}`,
  borderBottom: 'none',
  '&:first-of-type': {
    paddingLeft: theme.spacing(3),
    color: theme.palette.text.primary,
  },
})) as any;

export const EmptyStateRoot = styled(Box)(({ theme }) => ({
  padding: theme.spacing(4),
  textAlign: 'center',
  color: theme.palette.text.secondary,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 16,
  backgroundColor: theme.palette.background.paper,
})) as any;

export const SortLabel = styled(TableSortLabel)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightMedium,
  color: 'inherit',
  '&.Mui-active': {
    color: theme.palette.text.primary,
  },
})) as any;

export const PaginationRoot = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: theme.spacing(1),
  padding: theme.spacing(1.5, 2),
  borderTop: `1px solid ${theme.palette.divider}`,
})) as any;
