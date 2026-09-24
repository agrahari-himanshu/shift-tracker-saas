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
// label, first column gets extra left padding. `$sticky` (virtualized path
// only, DataTable.tsx) pins the header to the top of the scroll viewport —
// transient (style-only, never reaches the DOM).
export const HeaderCell = styled(TableCell, {
  shouldForwardProp: (prop) => prop !== '$sticky',
})<{ $sticky?: boolean }>(({ theme, $sticky }) => ({
  padding: theme.spacing(1.5),
  fontSize: theme.typography.body1.fontSize,
  fontWeight: theme.typography.fontWeightBold,
  color: theme.palette.text.secondary,
  backgroundColor: theme.palette.background.default,
  borderBottom: `1px solid ${theme.palette.divider}`,
  '&:first-of-type': {
    paddingLeft: theme.spacing(3),
  },
  ...($sticky
    ? {
        position: 'sticky',
        top: 0,
        zIndex: 1,
      }
    : {}),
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

// Filtered-to-zero treatment (marine-design-system.md, "Empty State —
// Two-Phase Pattern"): unlike `EmptyStateRoot`, this renders *inside* the
// table shell, below the still-visible header row — "table headers visible,
// inline 'no results' message below — no CTA" — since the filter bar and
// columns must stay visible/actionable so the user can adjust the filter
// that produced zero matches, distinct from a list that's genuinely empty.
export const NoResultsRow = styled(Box)(({ theme }) => ({
  padding: theme.spacing(3),
  textAlign: 'center',
  color: theme.palette.text.secondary,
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

// Row-range readout ("Showing 1-50 of 500") shown to the left of the
// Prev/Next controls when the caller supplies `totalCount` — sits in the
// same footer row via `justify-content: space-between` on `PaginationRoot`'s
// sibling usage in DataTableFooter.tsx.
export const PaginationRange = styled('span')(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: theme.typography.body2.fontSize,
  marginRight: 'auto',
})) as any;

// Centered "loading next chunk" row for `loadMode="infinite"` — sits inside
// the row list itself (not the pinned footer), immediately below the last
// currently-visible row, matching the design-system house pattern
// (`component-audit.md`): "a centered loader for subsequent-page fetches".
export const LoadMoreRoot = styled(Box)(({ theme }) => ({
  display: 'flex',
  justifyContent: 'center',
  padding: theme.spacing(2),
})) as any;

// Outer card shell for the virtualized path — border/radius/background move
// here (out of `VirtualScrollBody`) so the pinned pagination/load-more
// footer can sit *outside* the scrolling region while still appearing
// inside the same bordered card (fixes the footer-scrolls-away defect).
export const TableRoot = styled(Box)(({ theme }) => ({
  borderRadius: 16,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  overflow: 'hidden',
})) as any;

// Virtualized path (frontend TDD §7.2) — bounded to a fixed scroll viewport
// (`$containerHeight`, px) with `overflow-y: auto` so `useVirtualizer`'s
// `getScrollElement` has something to measure/scroll. Only owns the scroll
// behavior now — visual border/radius/background live on `TableRoot`, and
// `$fixedLayout` (set when at least one column declares a `width`) applies
// `table-layout: fixed` so column widths stop being recomputed from
// whichever rows happen to be mounted as the user scrolls.
// `$containerHeight`/`$fixedLayout` are transient (style-only, never reach the DOM).
export const VirtualScrollBody = styled(TableContainer, {
  shouldForwardProp: (prop) => prop !== '$containerHeight' && prop !== '$fixedLayout',
})<{ $containerHeight: number; $fixedLayout?: boolean }>(({ theme, $containerHeight, $fixedLayout }) => ({
  overflowY: 'auto',
  maxHeight: theme.spacing($containerHeight),
  '& table': {
    borderCollapse: 'separate',
    borderSpacing: 0,
    ...($fixedLayout ? { tableLayout: 'fixed' } : {}),
  },
})) as any;

// Leading/trailing spacer `<tr>`s that stand in for the rows scrolled past
// above/below the measured window — this is what lets `tbody` keep only the
// virtual items in the DOM while the scrollbar still reflects the *measured*
// total height (per-row heights come from `measureElement`, not a fixed
// estimate). `$height` is transient (style-only).
export const VirtualSpacerRow = styled(TableRow, {
  shouldForwardProp: (prop) => prop !== '$height',
})<{ $height: number }>(({ $height }) => ({
  height: $height,
  padding: 0,
  border: 'none',
  '& td': {
    padding: 0,
    border: 'none',
  },
})) as any;

// Same visual treatment as `BodyRow`, plus a `measureElement` ref target for
// dynamic row-height measurement (TimeLogRow's tooltip content needs its real
// rendered height, not a fixed guess).
export const VirtualBodyRow = styled(TableRow)(({ theme }) => ({
  cursor: 'default',
  transition: 'background-color 0.1s',
  '&:hover': {
    backgroundColor: theme.palette.background.default,
  },
})) as any;

// Row wrapper for the centered "loading next chunk" indicator — no border,
// no padding of its own; `LoadMoreRoot` (rendered inside its single cell)
// supplies the actual layout.
export const LoadMoreRow = styled(TableRow)(() => ({
  '& td': {
    padding: 0,
    border: 'none',
  },
})) as any;

// 1px `IntersectionObserver` target (marine-design-system.md /
// component-audit.md house pattern) that triggers `onLoadMore` once it
// scrolls into view — invisible, exists purely as a scroll-position signal.
export const SentinelRow = styled(TableRow)(() => ({
  height: 1,
  padding: 0,
  border: 'none',
  '& td': {
    padding: 0,
    border: 'none',
  },
})) as any;
