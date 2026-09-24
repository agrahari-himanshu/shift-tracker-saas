import { styled } from '@mui/material/styles';
import { Box } from '@mui/material';

// Marine Design System — `.table-toolbar` (marine-design-system.md, "Table
// Page Toolbar"): a flex row above the table, left group for search/filter
// controls, right group reserved for page-level actions (a bulk-action bar
// or view toggle would also live in `$right`, if this app ever adds one —
// out of scope here, see DataTable.tsx's revision note).
export const ToolbarRoot = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: theme.spacing(1.5),
  flexWrap: 'wrap',
  padding: theme.spacing(2),
  // Renders as the top section of the same bordered/rounded card as the
  // table (DataTable.tsx renders it as TableWrap/TableRoot's first child)
  // rather than a separate box floating above it — this divider is what
  // separates the toolbar from the header row instead of a gap between two
  // independently-bordered boxes.
  borderBottom: `1px solid ${theme.palette.divider}`,
})) as any;

export const ToolbarLeft = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: theme.spacing(1.5),
  flex: 1,
  flexWrap: 'wrap',
  minWidth: 0,
  // Constrain each filter control so the toolbar wraps sensibly instead of
  // one control stretching to fill the row (every FormField primitive here
  // is `fullWidth` internally).
  '& > *': {
    minWidth: 160,
    maxWidth: 280,
  },
})) as any;

export const ToolbarRight = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(1),
  flexShrink: 0,
  // Align with the FormField controls' own vertical rhythm (they render a
  // label above the input); nudge the clear button down to the input row.
  paddingTop: theme.spacing(3),
})) as any;
