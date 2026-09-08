import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

// This renders as the single-column cell content of a `DataTable` row (see
// `CompaniesView`), so it does not get its own bordered card shell — that
// would double up against the table's own `.tt-table-wrap` border per
// marine-design-system.md §Organisms → DataTable. Instead it uses the
// spacing scale (`--space-200` / 16px) and text-hierarchy tokens the doc
// uses inside table rows: primary black text for the identifying value,
// `--dark-gray` for the secondary line.
export const Root = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  width: '100%',
})) as any;

export const IdentityGroup = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(2),
  minWidth: 0,
})) as any;

export const NameStack = styled(Stack)(() => ({
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
})) as any;

export const CompanyName = styled(Typography)(({ theme }) => ({
  fontWeight: theme.typography.fontWeightBold,
  color: theme.palette.text.primary,
})) as any;

export const ActionsGroup = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(2),
  flexShrink: 0,
})) as any;
